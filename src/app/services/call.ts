import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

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
  private signalingChannel!: BroadcastChannel;

  private rtcConfig: RTCConfiguration = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
  };

  constructor() {}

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
      this.signalingChannel = new BroadcastChannel(`room-${roomId}`);
      
      // Set up message listener FIRST
      this.signalingChannel.onmessage = async (event) => {
        const message = event.data;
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
          await this.pc.addIceCandidate(new RTCIceCandidate(message.candidate));
        } else if (message.type === 'test') {
          console.log('Creator received test message from joiner');
        } else if (message.type === 'request-offer') {
          console.log('Creator received request for offer, resending...');
          // Resend the offer
        this.signalingChannel.postMessage({
          type: 'offer',
          offer: {
            type: 'offer',
            sdp: this.pc.localDescription?.sdp || ''
          },
          userName: userName
        });
        }
      };
      
      this.createPeerConnection();

      this.pc.onicecandidate = (event) => {
        if (event.candidate) {
          console.log('Sending ICE candidate from creator');
          this.signalingChannel.postMessage({
            type: 'ice-candidate',
            candidate: {
              candidate: event.candidate.candidate,
              sdpMLineIndex: event.candidate.sdpMLineIndex,
              sdpMid: event.candidate.sdpMid
            }
          });
        }
      };

      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      
      console.log('Sending offer from creator');
      this.signalingChannel.postMessage({
        type: 'offer',
        offer: {
          type: offer.type,
          sdp: offer.sdp
        },
        userName: userName
      });
      
      // Add a small delay to ensure joiner is ready
      setTimeout(() => {
        console.log('Resending offer after delay');
        this.signalingChannel.postMessage({
          type: 'offer',
          offer: {
            type: offer.type,
            sdp: offer.sdp
          }
        });
      }, 1000);
    } catch (error) {
      console.error('Error creating room:', error);
      throw error;
    }
  }

  async joinRoom(roomId: string, userName: string = '') {
    try {
      console.log('Joining room:', roomId);
      this.signalingChannel = new BroadcastChannel(`room-${roomId}`);
      
      // Set up message listener FIRST before creating peer connection
      this.signalingChannel.onmessage = async (event) => {
        const message = event.data;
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
          this.signalingChannel.postMessage({
            type: 'answer',
            answer: {
              type: answer.type,
              sdp: answer.sdp
            },
            userName: userName
          });
        } else if (message.type === 'ice-candidate') {
          console.log('Adding ICE candidate from creator');
          await this.pc.addIceCandidate(new RTCIceCandidate(message.candidate));
        }
      };
      
      this.createPeerConnection();

      this.pc.onicecandidate = (event) => {
        if (event.candidate) {
          console.log('Sending ICE candidate from joiner');
          this.signalingChannel.postMessage({
            type: 'ice-candidate',
            candidate: {
              candidate: event.candidate.candidate,
              sdpMLineIndex: event.candidate.sdpMLineIndex,
              sdpMid: event.candidate.sdpMid
            }
          });
        }
      };
      
      // Send a test message to confirm channel is working and request offer
      setTimeout(() => {
        console.log('Joiner sending test message and requesting offer');
        this.signalingChannel.postMessage({ type: 'test', message: 'joiner-ready' });
        this.signalingChannel.postMessage({ type: 'request-offer' });
      }, 500);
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

  async hangUp() {
    if (this.pc) this.pc.close();
    if (this.localMediaStream)
      this.localMediaStream.getTracks().forEach(t => t.stop());
    if (this.signalingChannel) {
      this.signalingChannel.close();
    }
  }
}
