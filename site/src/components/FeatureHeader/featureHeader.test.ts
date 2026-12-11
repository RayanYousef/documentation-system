import { describe, it, expect } from 'vitest';
import { featureHeaderOf } from './featureHeader';

describe('featureHeaderOf', () => {
  it('reads the card of a feature page', () => {
    expect(featureHeaderOf({ type: 'feature', version: '1.2.0', status: 'stable', owner: 'Networking team', description: 'Keeps crews in sync.' }, 'Networking'))
      .toEqual({ title: 'Networking', version: '1.2.0', status: 'stable', owner: 'Networking team', description: 'Keeps crews in sync.' });
  });

  it('leaves out what the page does not say, and ignores an unknown status', () => {
    expect(featureHeaderOf({ type: 'feature', status: 'finished', owner: '  ' }, 'Crafting'))
      .toEqual({ title: 'Crafting', version: null, status: null, owner: null, description: null });
  });

  it('shows no card on other pages', () => {
    expect(featureHeaderOf({ type: 'guide', version: '1.0.0' }, 'Guide')).toBeNull();
    expect(featureHeaderOf({}, 'Page')).toBeNull();
  });
});
