import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('sollte sonntags den Status closed und Geschlossen liefern', () => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date('2026-11-29T14:00:00'));
    expect(component.currentStatus).toBe('closed');
    expect(component.statusText).toBe('Geschlossen');
    jasmine.clock().uninstall();
  });

  it('sollte werktags waehrend der Oeffnungszeiten open und Geoeffnet liefern', () => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date('2026-11-30T14:00:00'));
    expect(component.currentStatus).toBe('open');
    expect(component.statusText).toBe('Geöffnet');
    jasmine.clock().uninstall();
  });
});
