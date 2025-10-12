import { Component, OnInit, ViewChild, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { WebRtcService } from '../../services/web-rtc';
import { SignalingService } from '../../services/signaling';
import { LocalVideo } from "../local-video/local-video";
import { RemoteVideo } from "../remote-video/remote-video";
import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, onValue, remove, push } from 'firebase/database';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-video-chat',
  imports: [CommonModule, LocalVideo, RemoteVideo],
  templateUrl: './video-chat.html',
  styleUrl: './video-chat.scss'
})
export class VideoChat implements OnInit, OnDestroy {
  localStream!: MediaStream;
  remoteStream!: MediaStream;
  peerConnection!: RTCPeerConnection;
  db = getDatabase(initializeApp(environment.firebase));
  roomId = '';
  userName = '';
  userRole = '';
  isConnected = false;
  connectionStatus = 'Disconnected';
  errorMessage = '';
  isRoomCreator = false;
  connectionTimeout: any;
  isMuted = false;
  joinRequest: any = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit() {
    // Get room ID and user info from route parameters
    this.route.params.subscribe(params => {
      this.roomId = params['roomId'] || 'default-room';
    });
    
    // Get user name and role from query parameters
    this.route.queryParams.subscribe(queryParams => {
      this.userName = queryParams['name'] || 'Anonymous';
      this.userRole = queryParams['role'] || 'joiner';
      this.isRoomCreator = this.userRole === 'creator';
      
      this.initializeFirebase();
    });
  }

  ngOnDestroy() {
    this.cleanup();
  }

  initializeFirebase() {
    if (this.isRoomCreator) {
      // Room creator - wait for join requests
      this.connectionStatus = `Room: ${this.roomId} - Waiting for participants...`;
      this.setupJoinRequestListener();
    } else {
      // Joiner - send join request
      this.connectionStatus = `Joining room: ${this.roomId}...`;
      this.sendJoinRequest();
    }
  }

  // Setup join request listener for room creator
  setupJoinRequestListener() {
    onValue(ref(this.db, `${this.roomId}/joinRequests`), (snapshot) => {
      const requests = snapshot.val();
      if (requests) {
        const requestKeys = Object.keys(requests);
        if (requestKeys.length > 0) {
          const latestRequest = requests[requestKeys[requestKeys.length - 1]];
          this.joinRequest = {
            id: requestKeys[requestKeys.length - 1],
            userName: latestRequest.userName,
            timestamp: latestRequest.timestamp
          };
          this.connectionStatus = `${this.joinRequest.userName} wants to join`;
        }
      }
    });
  }

  // Send join request for room joiner
  sendJoinRequest() {
    const requestData = {
      userName: this.userName,
      timestamp: Date.now()
    };
    
    push(ref(this.db, `${this.roomId}/joinRequests`), requestData)
      .then(() => {
        this.connectionStatus = 'Join request sent, waiting for approval...';
      })
      .catch((error) => {
        console.error('Error sending join request:', error);
        this.errorMessage = 'Failed to send join request';
      });
  }

  // Accept join request (room creator)
  acceptJoinRequest() {
    if (!this.joinRequest) return;
    
    // Clear join request
    remove(ref(this.db, `${this.roomId}/joinRequests/${this.joinRequest.id}`));
    
    // Send approval to joiner
    set(ref(this.db, `${this.roomId}/joinApproved`), {
      approved: true,
      timestamp: Date.now()
    });
    
    this.connectionStatus = `Calling ${this.joinRequest.userName}...`;
    this.joinRequest = null;
    
    // Auto start the call after accepting
    if (this.localStream) {
      setTimeout(() => {
        this.createOffer();
      }, 1000); // Wait 1 second for joiner to receive approval
    }
  }

  // Reject join request (room creator)
  rejectJoinRequest() {
    if (!this.joinRequest) return;
    
    // Clear join request
    remove(ref(this.db, `${this.roomId}/joinRequests/${this.joinRequest.id}`));
    
    this.joinRequest = null;
    this.connectionStatus = `Room: ${this.roomId} - Waiting for participants...`;
  }

  // Listen for join approval (room joiner)
  setupJoinApprovalListener() {
    onValue(ref(this.db, `${this.roomId}/joinApproved`), (snapshot) => {
      const approval = snapshot.val();
      if (approval && approval.approved) {
        this.connectionStatus = 'Join approved! Call starting...';
        // Clear approval
        remove(ref(this.db, `${this.roomId}/joinApproved`));
        
        // Auto setup peer connection for joiner
        if (this.localStream && !this.peerConnection) {
          this.setupPeerConnection();
        }
      }
    });
  }

  onLocalStream(stream: MediaStream) {
    this.localStream = stream;
    this.setupPeerConnection();
    
    if (this.isRoomCreator) {
      this.connectionStatus = 'Ready to accept calls';
    } else {
      this.connectionStatus = 'Ready to join call';
      this.setupJoinApprovalListener();
    }
  }

  setupPeerConnection() {
    if (!this.localStream) return;

    const iceConfig = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    };

    this.peerConnection = new RTCPeerConnection(iceConfig);

    // Add local tracks
    this.localStream.getTracks().forEach(track => {
      this.peerConnection.addTrack(track, this.localStream);
    });

    // Handle remote tracks
    this.peerConnection.ontrack = (event) => {
      this.remoteStream = event.streams[0];
      this.isConnected = true;
      this.connectionStatus = 'Connected';
      this.errorMessage = '';
      
      // Clear timeout when connected
      if (this.connectionTimeout) {
        clearTimeout(this.connectionTimeout);
        this.connectionTimeout = null;
      }
    };

    // Handle ICE candidates
    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        set(ref(this.db, `${this.roomId}/candidates/${Date.now()}`), event.candidate)
          .catch((error) => console.error('Error sending ICE candidate:', error));
      }
    };

    // Handle connection state changes
    this.peerConnection.onconnectionstatechange = () => {
      this.connectionStatus = this.peerConnection.connectionState;
      
      if (this.peerConnection.connectionState === 'connected') {
        this.isConnected = true;
        this.errorMessage = '';
      } else if (this.peerConnection.connectionState === 'failed') {
        this.errorMessage = 'Connection failed. Please try again.';
        this.isConnected = false;
      }
    };

    // Listen for offers
    onValue(ref(this.db, `${this.roomId}/offer`), async (snapshot) => {
      const offer = snapshot.val();
      if (offer && !this.peerConnection.remoteDescription && !this.isRoomCreator) {
        try {
        await this.peerConnection.setRemoteDescription(offer);
        const answer = await this.peerConnection.createAnswer();
        await this.peerConnection.setLocalDescription(answer);
          set(ref(this.db, `${this.roomId}/answer`), answer)
            .catch((error) => console.error('Error sending answer to Firebase:', error));
          this.connectionStatus = 'Answering call...';
          this.isRoomCreator = false; // Switch to answerer role
          
          // Clear the offer after processing
          setTimeout(() => {
            remove(ref(this.db, `${this.roomId}/offer`));
          }, 1000);
        } catch (error) {
          console.error('Error handling offer:', error);
          this.errorMessage = 'Error handling incoming call';
        }
      }
    });

    // Listen for answers
    onValue(ref(this.db, `${this.roomId}/answer`), async (snapshot) => {
      const answer = snapshot.val();
      if (answer && !this.peerConnection.remoteDescription && this.isRoomCreator) {
        try {
        await this.peerConnection.setRemoteDescription(answer);
          this.connectionStatus = 'Call answered';
          
          // Clear the answer after processing
          setTimeout(() => {
            remove(ref(this.db, `${this.roomId}/answer`));
          }, 1000);
        } catch (error) {
          console.error('Error handling answer:', error);
          this.errorMessage = 'Error handling call answer';
        }
      }
    });

    // Listen for ICE candidates
    onValue(ref(this.db, `${this.roomId}/candidates`), async (snapshot) => {
      const candidates = snapshot.val();
      if (candidates && this.peerConnection.remoteDescription) {
        try {
          // Handle multiple candidates
          Object.keys(candidates).forEach(async (key) => {
            const candidate = candidates[key];
            if (candidate) {
              await this.peerConnection.addIceCandidate(candidate);
            }
          });
        } catch (error) {
          console.error('Error adding ICE candidate:', error);
        }
      }
    });
  }

  async createOffer() {
    if (!this.peerConnection) {
      this.errorMessage = 'Please wait for camera access';
      return;
    }

    try {
      this.connectionStatus = 'Creating offer...';
      this.isRoomCreator = true;
    const offer = await this.peerConnection.createOffer();
    await this.peerConnection.setLocalDescription(offer);
      set(ref(this.db, `${this.roomId}/offer`), offer)
        .catch((error) => console.error('Error sending offer to Firebase:', error));
      this.connectionStatus = 'Offer sent, waiting for answer...';
      this.errorMessage = '';
      
      // Set timeout for connection
      this.connectionTimeout = setTimeout(() => {
        if (!this.isConnected) {
          this.connectionStatus = 'No response from other user';
          this.errorMessage = 'No one joined the room. Share the room ID with someone to test.';
        }
      }, 30000); // 30 seconds timeout
      
    } catch (error) {
      console.error('Error creating offer:', error);
      this.errorMessage = 'Error creating call offer';
    }
  }

  // Auto-start call when someone joins the room
  async autoStartCall() {
    if (!this.peerConnection) {
      return;
    }

    // Wait a bit to see if someone else creates an offer
    setTimeout(async () => {
      if (!this.isConnected) {
        await this.createOffer();
      }
    }, 2000); // Wait 2 seconds
  }


  // Toggle microphone mute/unmute
  toggleMute() {
    if (this.localStream) {
      const audioTracks = this.localStream.getAudioTracks();
      audioTracks.forEach(track => {
        track.enabled = !track.enabled;
      });
      this.isMuted = !this.isMuted;
      console.log('Microphone', this.isMuted ? 'muted' : 'unmuted');
    }
  }

  goBackToRoomSetup() {
    this.cleanup();
    this.router.navigate(['/']);
  }

  async endCall() {
    if (this.peerConnection) {
      this.peerConnection.close();
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
    }
    this.remoteStream = null as any;
    this.isConnected = false;
    this.connectionStatus = 'Call ended';
    this.isRoomCreator = false;
    this.isMuted = false;
    
    // Clear timeout
    if (this.connectionTimeout) {
      clearTimeout(this.connectionTimeout);
      this.connectionTimeout = null;
    }
    
    this.cleanup();
  }

  private cleanup() {
    // Clean up Firebase data
    remove(ref(this.db, this.roomId));
  }
}