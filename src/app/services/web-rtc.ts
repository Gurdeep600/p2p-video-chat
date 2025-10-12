import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class WebRtcService {
  public peerConnection!: RTCPeerConnection;
  public localStream!: MediaStream;
  public remoteStream!: MediaStream;

  iceConfig = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
  };

  constructor() {}

  async initLocalStream() {
    this.localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    this.remoteStream = new MediaStream();
  }

  createPeerConnection() {
    this.peerConnection = new RTCPeerConnection(this.iceConfig);

    this.peerConnection.ontrack = (event) => {
      event.streams[0].getTracks().forEach(track => {
        this.remoteStream.addTrack(track);
      });
    };

    this.localStream.getTracks().forEach(track => {
      this.peerConnection.addTrack(track, this.localStream);
    });
  }
}
