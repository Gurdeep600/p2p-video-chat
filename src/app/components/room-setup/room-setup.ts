import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-room-setup',
  imports: [CommonModule, FormsModule],
  templateUrl: './room-setup.html',
  styleUrl: './room-setup.scss'
})
export class RoomSetup {
  roomId: string = '';
  userName: string = '';
  isCreatingRoom = false;
  isJoiningRoom = false;
  errorMessage = '';

  constructor(private router: Router) {}

  generateRoomId(): string {
    // Generate a random 6-character room ID
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  createRoom() {
    if (this.isCreatingRoom || !this.userName.trim()) return;
    
    this.isCreatingRoom = true;
    this.errorMessage = '';
    
    // Generate new room ID
    this.roomId = this.generateRoomId();
    
    // Navigate to video chat with room ID and user name
    setTimeout(() => {
      this.router.navigate(['/video-chat', this.roomId], { 
        queryParams: { 
          name: this.userName.trim(),
          role: 'creator' 
        } 
      });
    }, 500);
  }

  joinRoom() {
    if (this.isJoiningRoom) {
      return;
    }
    
    if (!this.roomId || !this.roomId.trim()) {
      this.errorMessage = 'Please enter a room ID';
      return;
    }
    
    if (!this.userName || !this.userName.trim()) {
      this.errorMessage = 'Please enter your name';
      return;
    }
    
    this.isJoiningRoom = true;
    this.errorMessage = '';
    
    // Navigate to video chat with provided room ID and user name
    setTimeout(() => {
      this.router.navigate(['/video-chat', this.roomId.toUpperCase()], { 
        queryParams: { 
          name: this.userName.trim(),
          role: 'joiner' 
        } 
      });
    }, 500);
  }

  onRoomIdChange() {
    // Convert to uppercase and remove spaces
    this.roomId = this.roomId.toUpperCase().replace(/\s/g, '');
    this.errorMessage = '';
  }
}
