import { Injectable, Inject, Optional } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Database, ref, set, off, onDisconnect, serverTimestamp, getDatabase, push, onChildAdded } from 'firebase/database';
import { initializeApp } from 'firebase/app';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class Call {
  pc!: RTCPeerConnection;
  localStream = new BehaviorSubject<MediaStream | null>(null);
  remoteStream = new BehaviorSubject<MediaStream | null>(null);
  remoteUserName = new BehaviorSubject<string>('');
  private localMediaStream!: MediaStream;
  private remoteMediaStream!: MediaStream;
  private database!: Database;
  private roomRef: any;
  private signalingListeners: any[] = [];

  private rtcConfig: RTCConfiguration = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { 
        urls: 'turn:openrelay.metered.ca:80',
        username: 'openrelayproject',
        credential: 'openrelayproject'
      },
      { 
        urls: 'turn:openrelay.metered.ca:443',
        username: 'openrelayproject',
        credential: 'openrelayproject'
      },
      { 
        urls: 'turn:openrelay.metered.ca:443?transport=tcp',
        username: 'openrelayproject',
        credential: 'openrelayproject'
      }
    ]
  };

  constructor(@Optional() @Inject('DATABASE') database: Database | null) {
    if (database) {
      this.database = database;
    } else {
      // Fallback: initialize Firebase if not provided
      console.warn('Database not provided, initializing Firebase...');
      const app = initializeApp(environment.firebase);
      this.database = getDatabase(app);
    }
  }

  async initLocalMedia(audio = true, video = true) {
    this.localMediaStream = await navigator.mediaDevices.getUserMedia({ video, audio });
    this.localStream.next(this.localMediaStream);
  }

  private createPeerConnection() {
    console.log('Creating peer connection');
    this.pc = new RTCPeerConnection(this.rtcConfig);
    this.remoteMediaStream = new MediaStream();
    this.remoteStream.next(this.remoteMediaStream);

    this.pc.ontrack = (event) => {
      console.log('Received remote track:', event.track.kind);
      event.streams[0].getTracks().forEach(track => {
        this.remoteMediaStream.addTrack(track);
      });
    };

    this.pc.onconnectionstatechange = () => {
      console.log('Connection state:', this.pc.connectionState);
    };

    this.pc.oniceconnectionstatechange = () => {
      console.log('ICE connection state:', this.pc.iceConnectionState);
    };

    if (this.localMediaStream) {
      this.localMediaStream.getTracks().forEach(track => {
        console.log('Adding local track:', track.kind);
        this.pc.addTrack(track, this.localMediaStream);
      });
    }
  }

  async createRoom(roomId: string, userName: string = '') {
    try {
      console.log('Creating room:', roomId);
      this.roomRef = ref(this.database, `rooms/${roomId}`);
      
      // Clean up any existing listeners
      this.cleanupSignaling();
      
      // Set up message listener for joiner messages (using child_added to handle multiple messages)
      const joinerMessagesRef = ref(this.database, `rooms/${roomId}/joiner/messages`);
      const joinerListener = onChildAdded(joinerMessagesRef, async (snapshot) => {
        const message = snapshot.val();
        if (!message) return;
        
        console.log('Creator received message:', message.type, message);
        
        if (message.type === 'answer' && !this.pc.currentRemoteDescription) {
          console.log('Setting remote description from answer');
          await this.pc.setRemoteDescription(new RTCSessionDescription(message.answer));
          
          // Set remote user name
          if (message.userName) {
            this.remoteUserName.next(message.userName);
          }
        } else if (message.type === 'ice-candidate') {
          console.log('Adding ICE candidate from joiner');
          if (message.candidate) {
            try {
              await this.pc.addIceCandidate(new RTCIceCandidate(message.candidate));
            } catch (error) {
              console.warn('Error adding ICE candidate:', error);
            }
          }
        } else if (message.type === 'request-offer') {
          console.log('Creator received request for offer, resending...');
          // Resend the offer
          if (this.pc.localDescription) {
            await push(ref(this.database, `rooms/${roomId}/creator/messages`), {
              type: 'offer',
              offer: {
                type: this.pc.localDescription.type,
                sdp: this.pc.localDescription.sdp
              },
              userName: userName,
              timestamp: serverTimestamp()
            });
          }
        }
      });
      this.signalingListeners.push({ ref: joinerMessagesRef, listener: joinerListener });
      
      this.createPeerConnection();

      this.pc.onicecandidate = (event) => {
        if (event.candidate) {
          console.log('Sending ICE candidate from creator');
          push(ref(this.database, `rooms/${roomId}/creator/messages`), {
            type: 'ice-candidate',
            candidate: {
              candidate: event.candidate.candidate,
              sdpMLineIndex: event.candidate.sdpMLineIndex,
              sdpMid: event.candidate.sdpMid
            },
            timestamp: serverTimestamp()
          });
        }
      };

      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      
      console.log('Sending offer from creator');
      await push(ref(this.database, `rooms/${roomId}/creator/messages`), {
        type: 'offer',
        offer: {
          type: offer.type,
          sdp: offer.sdp
        },
        userName: userName,
        timestamp: serverTimestamp()
      });
      
      // Set up cleanup on disconnect
      onDisconnect(ref(this.database, `rooms/${roomId}/creator`)).remove();
    } catch (error) {
      console.error('Error creating room:', error);
      throw error;
    }
  }

  async joinRoom(roomId: string, userName: string = '') {
    try {
      console.log('Joining room:', roomId);
      this.roomRef = ref(this.database, `rooms/${roomId}`);
      
      // Clean up any existing listeners
      this.cleanupSignaling();
      
      // Set up message listener for creator messages (using child_added to handle multiple messages)
      const creatorMessagesRef = ref(this.database, `rooms/${roomId}/creator/messages`);
      const creatorListener = onChildAdded(creatorMessagesRef, async (snapshot) => {
        const message = snapshot.val();
        if (!message) return;
        
        console.log('Joiner received message:', message.type, message);
        
        if (message.type === 'offer' && !this.pc.currentRemoteDescription) {
          console.log('Setting remote description from offer');
          await this.pc.setRemoteDescription(new RTCSessionDescription(message.offer));
          
          // Set remote user name
          if (message.userName) {
            this.remoteUserName.next(message.userName);
          }
          
          const answer = await this.pc.createAnswer();
          await this.pc.setLocalDescription(answer);
          
          console.log('Sending answer from joiner');
          await push(ref(this.database, `rooms/${roomId}/joiner/messages`), {
            type: 'answer',
            answer: {
              type: answer.type,
              sdp: answer.sdp
            },
            userName: userName,
            timestamp: serverTimestamp()
          });
        } else if (message.type === 'ice-candidate') {
          console.log('Adding ICE candidate from creator');
          if (message.candidate) {
            try {
              await this.pc.addIceCandidate(new RTCIceCandidate(message.candidate));
            } catch (error) {
              console.warn('Error adding ICE candidate:', error);
            }
          }
        }
      });
      this.signalingListeners.push({ ref: creatorMessagesRef, listener: creatorListener });
      
      this.createPeerConnection();

      this.pc.onicecandidate = (event) => {
        if (event.candidate) {
          console.log('Sending ICE candidate from joiner');
          push(ref(this.database, `rooms/${roomId}/joiner/messages`), {
            type: 'ice-candidate',
            candidate: {
              candidate: event.candidate.candidate,
              sdpMLineIndex: event.candidate.sdpMLineIndex,
              sdpMid: event.candidate.sdpMid
            },
            timestamp: serverTimestamp()
          });
        }
      };
      
      // Request offer from creator
      setTimeout(() => {
        console.log('Joiner requesting offer');
        push(ref(this.database, `rooms/${roomId}/joiner/messages`), {
          type: 'request-offer',
          timestamp: serverTimestamp()
        });
      }, 500);
      
      // Set up cleanup on disconnect
      onDisconnect(ref(this.database, `rooms/${roomId}/joiner`)).remove();
    } catch (error) {
      console.error('Error joining room:', error);
      throw error;
    }
  }

  toggleMute(): boolean {
    if (!this.localMediaStream) return false;
    
    const audioTracks = this.localMediaStream.getAudioTracks();
    if (audioTracks.length === 0) return false;
    
    const isMuted = !audioTracks[0].enabled;
    audioTracks.forEach(track => {
      track.enabled = isMuted;
    });
    
    return isMuted;
  }

  isMuted(): boolean {
    if (!this.localMediaStream) return false;
    
    const audioTracks = this.localMediaStream.getAudioTracks();
    if (audioTracks.length === 0) return false;
    
    return !audioTracks[0].enabled;
  }

  private cleanupSignaling() {
    // Remove all Firebase listeners
    this.signalingListeners.forEach(({ ref, listener }) => {
      off(ref, 'child_added', listener);
    });
    this.signalingListeners = [];
  }

  async hangUp() {
    if (this.pc) this.pc.close();
    if (this.localMediaStream)
      this.localMediaStream.getTracks().forEach(t => t.stop());
    
    // Clean up Firebase listeners and data
    this.cleanupSignaling();
    
    if (this.roomRef) {
      // Clean up room data
      try {
        await set(this.roomRef, null);
      } catch (error) {
        console.error('Error cleaning up room:', error);
      }
    }
  }
}
