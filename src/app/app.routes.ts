import { Routes } from '@angular/router';
import { Room } from './room/room';


export const routes: Routes = [
  { path: '', redirectTo: 'room', pathMatch: 'full' },
  { path: 'room', component: Room },
  { path: 'room/:roomId', component: Room }
];
