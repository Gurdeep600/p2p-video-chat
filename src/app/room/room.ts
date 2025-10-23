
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
  userName = '';
  remoteUserName = '';
  joined = false;

  constructor(private callService: Call) {}

  ngOnInit() {
    this.callService.localStream.subscribe(stream => {
      if (stream) {
        // Use setTimeout to ensure video element is rendered
        setTimeout(() => {
          if (this.localVideo?.nativeElement) {
            this.localVideo.nativeElement.srcObject = stream;
          }
        }, 100);
      }
    });
    this.callService.remoteStream.subscribe(stream => {
      if (stream) {
        // Use setTimeout to ensure video element is rendered
        setTimeout(() => {
          if (this.remoteVideo?.nativeElement) {
            this.remoteVideo.nativeElement.srcObject = stream;
          }
        }, 100);
      }
    });
    this.callService.remoteUserName.subscribe(name => {
      this.remoteUserName = name;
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
      await this.callService.createRoom(this.roomId, this.userName || 'User');
      this.joined = true;
      console.log('Room created successfully!');

      // Ensure video elements are assigned after joining
      setTimeout(() => {
        this.assignVideoStreams();
      }, 200);
    } catch (error) {
      console.error('Error creating room:', error);
      alert('Error creating room. Please check your internet connection and try again.');
    }
  }

  async joinRoom() {
    if (!this.roomId.trim()) {
      alert('⚠️ Please enter Room ID!');
      return;
    }
    
    try {
      console.log('Initializing local media...');
      await this.callService.initLocalMedia();
      console.log('Joining room...');
      await this.callService.joinRoom(this.roomId, this.userName || 'User');
      this.joined = true;
      console.log('Room joined successfully!');

      // Ensure video elements are assigned after joining
      setTimeout(() => {
        this.assignVideoStreams();
      }, 200);
    } catch (error) {
      console.error('Error joining room:', error);
      alert('Error joining room. Please check the room ID and your internet connection.');
    }
  }

  async hangUp() {
    await this.callService.hangUp();
    this.joined = false;
    this.remoteUserName = '';
  }


  private assignVideoStreams() {
    // Assign local stream
    if (this.callService.localStream.value && this.localVideo?.nativeElement) {
      this.localVideo.nativeElement.srcObject = this.callService.localStream.value;
    }
    
    // Assign remote stream
    if (this.callService.remoteStream.value && this.remoteVideo?.nativeElement) {
      this.remoteVideo.nativeElement.srcObject = this.callService.remoteStream.value;
    }
  }

  ngOnDestroy() {
    this.callService.hangUp();
  }
}