import { Injectable } from '@angular/core';
import { AngularFirestore } from '@angular/fire/compat/firestore';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class SignalingService {
  constructor(private firestore: AngularFirestore) {}

  createCall(id: string, offer: any) {
    return this.firestore.collection('calls').doc(id).set({ offer });
  }

  listenOffer(id: string): Observable<any> {
    return this.firestore.collection('calls').doc(id).valueChanges();
  }

  addAnswer(id: string, answer: any) {
    return this.firestore.collection('calls').doc(id).update({ answer });
  }

  listenAnswer(id: string): Observable<any> {
    return this.firestore.collection('calls').doc(id).valueChanges();
  }

  addIceCandidate(id: string, candidate: any, type: 'caller' | 'callee') {
    return this.firestore.collection('calls').doc(id).collection(type + '_candidates').add(candidate);
  }

  listenIceCandidates(id: string, type: 'caller' | 'callee'): Observable<any> {
    return this.firestore.collection('calls').doc(id).collection(type + '_candidates').valueChanges();
  }
}
