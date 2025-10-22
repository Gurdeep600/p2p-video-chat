
import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Firestore } from '@angular/fire/firestore';
import { Call } from '../services/call';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-room',
  imports: [FormsModule],
  templateUrl: './room.html',
  styleUrl: './room.scss',
  standalone: true,
})
export class Room implements OnInit, OnDestroy {
  @ViewChild('localVideo') localVideo!: ElementRef<HTMLVideoElement>;
  @ViewChild('remoteVideo') remoteVideo!: ElementRef<HTMLVideoElement>;

  roomId = '';
  joined = false;

  constructor(private callService: Call) {}

  ngOnInit() {
    this.callService.localStream.subscribe(stream => {
      if (stream) this.localVideo.nativeElement.srcObject = stream;
    });
    this.callService.remoteStream.subscribe(stream => {
      if (stream) this.remoteVideo.nativeElement.srcObject = stream;
    });
  }

  // Auto-generate room ID
  generateRoomId() {
    this.roomId = Math.random().toString(36).substring(2, 8); // 6-char random
  }

  async createRoom() {
    try {
      if (!this.roomId) this.generateRoomId(); // agar empty ho to generate
      console.log('Initializing local media...');
      await this.callService.initLocalMedia();
      console.log('Creating room...');
      await this.callService.createRoom(this.roomId);
      this.joined = true;
      console.log('Room created successfully!');
    } catch (error) {
      console.error('Error creating room:', error);
      alert('Error creating room. Please check your internet connection and try again.');
    }
  }

  async joinRoom() {
    try {
      if (!this.roomId) return alert('Room ID missing!');
      console.log('Initializing local media...');
      await this.callService.initLocalMedia();
      console.log('Joining room...');
      await this.callService.joinRoom(this.roomId);
      this.joined = true;
      console.log('Room joined successfully!');
    } catch (error) {
      console.error('Error joining room:', error);
      alert('Error joining room. Please check the room ID and your internet connection.');
    }
  }

  async hangUp() {
    await this.callService.hangUp();
    this.joined = false;
  }

  copyLink() {
    const url = `${window.location.origin}/room/${this.roomId}`;
    navigator.clipboard.writeText(url);
    alert('Room link copied to clipboard!');
  }

  ngOnDestroy() {
    this.callService.hangUp();
  }
}