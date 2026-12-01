import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addPlayerToTable,
  applyPlayerAction,
  createTableState,
  sanitizeTableForPlayer,
  startNewHand,
} from '../shared/pokerEngine';
import {
  CHIP_DENOM_AUDIO_LIBRARY,
  classifyChipBetWeight,
  computeChipAcousticLayering,
  computeChipImpactOffsets,
  decomposeChipBetAudio,
  getTurnCueKey,
  SoundFx,
} from './soundFx';

test('master mute gates music and effects, stops playing speech and discards late clips', async (t) => {
  const node = () => ({
    connections: new Set<unknown>(),
    connect<T>(next: T) { this.connections.add(next); return next; },
    disconnect() { this.connections.clear(); },
  });
  const parameter = () => ({
    value: 1,
    setValueAtTime(value: number) { this.value = value; },
    cancelScheduledValues() {},
    linearRampToValueAtTime() {},
  });
  const gain = () => ({ ...node(), gain: parameter() });
  const gains: ReturnType<typeof gain>[] = [];
  const destination = {};
  const filter = { ...node(), frequency: parameter(), Q: parameter() };
  const source = () => ({
    ...node(), started: false, stopped: false,
    start() { this.started = true; }, stop() { this.stopped = true; },
  });
  const clips: ReturnType<typeof source>[] = [];
  class TestContext {
    state = 'running';
    currentTime = 1;
    sampleRate = 8000;
    destination = destination;
    createGain() { const g = gain(); gains.push(g); return g; }
    createBiquadFilter() { return filter; }
    createBuffer() { return { getChannelData: () => new Float32Array(1) }; }
    createBufferSource() { const clip = source(); clips.push(clip); return clip; }
    async decodeAudioData() { return {}; }
  }
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    AudioContext: TestContext, setInterval: () => 1, localStorage: { getItem: () => null, setItem() {} },
  } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  let finishLoading!: (response: Response) => void;
  t.mock.method(globalThis, 'fetch', (url: string) => url === 'pending'
    ? new Promise<Response>(resolve => { finishLoading = resolve; })
    : Promise.resolve(new Response('clip')));

  const audio = new SoundFx();
  audio.notifyUserInteraction();
  await audio.playQuickChatVoice('ready');
  const master = gains.find(g => g.connections.has(destination))!;
  const effects = gains.find(g => clips[0].connections.has(g))!;
  assert.ok(filter.connections.has(master) && effects.connections.has(master));
  assert.ok(clips[0].started);
  const pending = audio.playQuickChatVoice('pending');
  audio.setMuted(true);
  assert.equal(master.gain.value, 0);
  assert.ok(clips[0].stopped);
  assert.equal(effects.connections.size, 0, 'old scheduled effects are permanently disconnected');
  audio.setBgmEnabled(false);
  audio.setBgmEnabled(true);
  audio.notifyUserInteraction();
  assert.equal(master.gain.value, 0, 'the music setting and user gestures preserve master mute');
  await audio.playQuickChatVoice('ready');
  audio.setMuted(false);
  assert.equal(master.gain.value, 1);
  finishLoading(new Response('late clip'));
  await pending;
  assert.equal(clips.length, 1, 'a pre-mute request cannot start after unmuting');
  await audio.playQuickChatVoice('ready');
  assert.equal(clips.length, 2);
  assert.ok(clips[1].started);
});

test('turn cue identifies only an actionable turn, including consecutive turns across streets', () => {
  const table = createTableState('CUE', 10, 20, 2000, 0);
  const key = (id: string) => getTurnCueKey(sanitizeTableForPlayer(table, id), id);
  addPlayerToTable(table, { id: 'a', name: 'A' });
  addPlayerToTable(table, { id: 'b', name: 'B' });
  assert.equal(key('a'), null);
  startNewHand(table, () => 0.5);
  assert.ok(key('a'));
  assert.equal(key('b'), null);
  assert.equal(key('spectator'), null);

  assert.ok(applyPlayerAction(table, 'a', { type: 'call' }).ok);
  const preflop = key('b');
  assert.ok(preflop);
  assert.equal(key('b'), preflop);
  assert.equal(key('a'), null);
  assert.ok(applyPlayerAction(table, 'b', { type: 'check' }).ok);
  const flop = key('b');
  assert.ok(flop);
  assert.notEqual(flop, preflop);
  assert.ok(applyPlayerAction(table, 'b', { type: 'check' }).ok);
  assert.ok(applyPlayerAction(table, 'a', { type: 'raise', amount: 40 }).ok);
  assert.ok(key('b'));
  assert.notEqual(key('b'), flop);
  assert.ok(applyPlayerAction(table, 'b', { type: 'fold' }).ok);
  assert.equal(key('b'), null);
  assert.equal(key('a'), null);
});

test('CHIP_DENOM_AUDIO_LIBRARY models heavier mass and lower modal frequency for higher denominations', () => {
  const denoms = [5, 25, 100, 500, 1000] as const;
  for (let i = 1; i < denoms.length; i++) {
    const prev = CHIP_DENOM_AUDIO_LIBRARY[denoms[i - 1]];
    const curr = CHIP_DENOM_AUDIO_LIBRARY[denoms[i]];
    assert.ok(curr.massGrams > prev.massGrams);
    assert.ok(curr.modalFreqA < prev.modalFreqA);
    assert.ok(curr.bodyStartHz < prev.bodyStartHz);
    assert.ok(curr.decaySec > prev.decaySec);
  }
});

test('classifyChipBetWeight scales acoustic heft across small call, medium raise, heavy bet, and all-in', () => {
  assert.equal(
    classifyChipBetWeight({ amount: 20, actionKind: 'call', bigBlind: 20, pot: 60 }),
    'light'
  );
  assert.equal(
    classifyChipBetWeight({ amount: 60, actionKind: 'raise', bigBlind: 20, pot: 120 }),
    'medium'
  );
  assert.equal(
    classifyChipBetWeight({ amount: 200, actionKind: 'raise', bigBlind: 20, pot: 240 }),
    'heavy'
  );
  assert.equal(
    classifyChipBetWeight({ amount: 600, actionKind: 'allin', bigBlind: 20, pot: 300 }),
    'massive'
  );
  assert.equal(
    classifyChipBetWeight({ amount: 1200, actionKind: 'call', bigBlind: 20, pot: 1500 }),
    'massive'
  );
});

test('decomposeChipBetAudio decomposes bet sizes into high-to-low denominations and enriches massive stacks', () => {
  assert.deepEqual(decomposeChipBetAudio(30, 'light'), [25, 5]);
  const massiveAllIn = decomposeChipBetAudio(1500, 'massive');
  assert.ok(massiveAllIn.includes(1000));
  assert.ok(massiveAllIn.includes(500));
  assert.ok(massiveAllIn.length >= 5);
});

test('computeChipImpactOffsets is strictly monotonically increasing across all-in cascades', () => {
  const offsets = computeChipImpactOffsets(8, 0.036, true);
  assert.equal(offsets.length, 8);
  assert.equal(offsets[0], 0);
  for (let i = 1; i < offsets.length; i++) {
    assert.ok(
      offsets[i] > offsets[i - 1],
      `Expected offset[${i}] (${offsets[i]}) > offset[${i - 1}] (${offsets[i - 1]})`
    );
  }
});

test('computeChipAcousticLayering expands stereo spread, brightness, felt thud, and harmonic tail with bet size', () => {
  const light = computeChipAcousticLayering({ amount: 20, actionKind: 'call', bigBlind: 20, pot: 60 });
  const medium = computeChipAcousticLayering({ amount: 80, actionKind: 'raise', bigBlind: 20, pot: 120 });
  const heavy = computeChipAcousticLayering({ amount: 260, actionKind: 'raise', bigBlind: 20, pot: 300 });
  const massive = computeChipAcousticLayering({ amount: 1200, actionKind: 'allin', bigBlind: 20, pot: 600 });

  assert.equal(light.weightTier, 'light');
  assert.equal(medium.weightTier, 'medium');
  assert.equal(heavy.weightTier, 'heavy');
  assert.equal(massive.weightTier, 'massive');

  assert.ok(light.stereoSpread < medium.stereoSpread);
  assert.ok(medium.stereoSpread < heavy.stereoSpread);
  assert.ok(heavy.stereoSpread < massive.stereoSpread);

  assert.ok(light.tableThudWeight < medium.tableThudWeight);
  assert.ok(medium.tableThudWeight < heavy.tableThudWeight);
  assert.ok(heavy.tableThudWeight < massive.tableThudWeight);

  assert.equal(light.harmonicTailGain, 0);
  assert.ok(medium.harmonicTailGain > 0);
  assert.ok(heavy.harmonicTailGain > medium.harmonicTailGain);
  assert.ok(massive.harmonicTailGain > heavy.harmonicTailGain);
  assert.equal(light.duckBgm, false);
  assert.equal(massive.duckBgm, true);
});


