import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-header',
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss'
})
export class HeaderComponent {
  get currentStatus(): 'open' | 'closing-soon' | 'closed' {
    const currentDate = new Date();
    if (currentDate.getDay() === 0) {
      return 'closed';
    }
    const currentHourDecimal = currentDate.getHours() + currentDate.getMinutes() / 60;
    const openingHour = 11;
    const closingHour = 21.5;

    if (currentHourDecimal < openingHour || currentHourDecimal >= closingHour) {
      return 'closed';
    }
    return (closingHour - currentHourDecimal <= 0.51) ? 'closing-soon' : 'open';
  }

  get statusText(): string {
    const labels = { open: 'Geöffnet', 'closing-soon': 'Schließt bald', closed: 'Geschlossen' };
    return labels[this.currentStatus];
  }
}
