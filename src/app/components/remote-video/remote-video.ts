import { Component, ElementRef, Input, OnChanges, SimpleChanges, ViewChild } from '@angular/core';

@Component({
  selector: 'app-remote-video',
  imports: [],
  templateUrl: './remote-video.html',
  styleUrl: './remote-video.scss'
})
export class RemoteVideo implements OnChanges {
  @Input() remoteStream!: MediaStream;
  @ViewChild('remoteVideo') remoteVideo!: ElementRef<HTMLVideoElement>;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['remoteStream'] && this.remoteStream) {
      this.remoteVideo.nativeElement.srcObject = this.remoteStream;
    }
  }
}
