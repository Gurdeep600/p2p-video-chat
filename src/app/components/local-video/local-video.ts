import { Component, ElementRef, EventEmitter, OnInit, Output, ViewChild } from '@angular/core';

@Component({
  selector: 'app-local-video',
  imports: [],
  templateUrl: './local-video.html',
  styleUrl: './local-video.scss'
})
export class LocalVideo implements OnInit {
  @ViewChild('localVideo') localVideo!: ElementRef<HTMLVideoElement>;
  @Output() streamReady = new EventEmitter<MediaStream>();
  localStream!: MediaStream;

  async ngOnInit() {
    await this.startLocalStream();
  }

  async startLocalStream() {
    this.localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    this.localVideo.nativeElement.srcObject = this.localStream;
    this.streamReady.emit(this.localStream);
  }
}