import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RemoteVideo } from './remote-video';

describe('RemoteVideo', () => {
  let component: RemoteVideo;
  let fixture: ComponentFixture<RemoteVideo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RemoteVideo]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RemoteVideo);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
