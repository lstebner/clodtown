import { describe, expect, it } from 'vitest';
import { Game, PAINTS, createState, index, type Paint } from '../src/sim';
import { PAINT } from '../src/ui/theme';

const town = () => { const g = new Game(createState(3)), home = index(g.state).structures.find((x) => x.def === 'apartment')!; g.state.cash = 1e5; return { g, s: g.state, home }; };

describe('colours', () => {
  it('can be chosen for walls and roof apart, for nothing, and are kept in the save', () => {
    const { g, s, home } = town(), cash = s.cash;
    expect(g.dispatch({ type: 'paint', id: home.id, part: 'wall', colour: 'teal' }).ok).toBe(true);
    g.dispatch({ type: 'paint', id: home.id, part: 'trim', colour: 'red' });
    expect(home.paint).toEqual({ wall: 'teal', trim: 'red' });
    expect(s.cash).toBe(cash);
    expect(Game.load(g.save())!.state.structures[home.id].paint).toEqual({ wall: 'teal', trim: 'red' });
  });
  it('can be taken off again, which leaves nothing behind', () => {
    const { g, home } = town();
    g.dispatch({ type: 'paint', id: home.id, part: 'wall', colour: 'navy' });
    g.dispatch({ type: 'paint', id: home.id, part: 'wall', colour: null });
    expect(home.paint).toBeUndefined();
  });
  it('turn down a colour that does not exist', () => {
    const { g, home } = town();
    expect(g.dispatch({ type: 'paint', id: home.id, part: 'wall', colour: 'plaid' as Paint }).ok).toBe(false);
    expect(home.paint).toBeUndefined();
  });
  it('can be copied to every building of the same type, and to no others', () => {
    const { g, s, home } = town();
    for (const c of [3, 4]) g.dispatch({ type: 'build', def: 'apartment', c, r: 3 });
    g.dispatch({ type: 'paint', id: home.id, part: 'trim', colour: 'plum' });
    g.dispatch({ type: 'paintAll', id: home.id });
    const painted = index(s).structures.filter((x) => x.paint);
    expect(painted.length).toBe(3);
    expect(painted.every((x) => x.def === 'apartment' && x.paint!.trim === 'plum')).toBe(true);
    g.dispatch({ type: 'paint', id: home.id, part: 'trim', colour: 'blue' });
    expect(painted.filter((x) => x.paint!.trim === 'plum').length).toBe(2);
  });
  it('all have something to look like', () => { for (const c of PAINTS) expect(PAINT[c]).toMatch(/^#[0-9a-f]{6}$/); });
});
