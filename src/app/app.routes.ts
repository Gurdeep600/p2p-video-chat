import { Routes } from '@angular/router';
import { RoomSetup } from './components/room-setup/room-setup';
import { VideoChat } from './components/video-chat/video-chat';

export const routes: Routes = [
  { path: '', component: RoomSetup },
  { path: 'video-chat/:roomId', component: VideoChat },
  { path: '**', redirectTo: '' }
];
