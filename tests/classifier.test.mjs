import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const defaults = require('../src/defaults.js');
const { classifyVideo } = require('../src/classifier.js');

const baseSettings = { ...defaults.DEFAULT_SETTINGS };

test('keeps core software engineering, coding, and CS videos', () => {
  const cases = [
    { title: 'How Linux Kernel Memory Management Works', channel: 'Core Dumped' },
    { title: 'Learn C++20 Concepts and Ranges in 20 Minutes', channel: 'Some Dev' },
    { title: 'Building a Distributed Key-Value Store with Raft Consensus', channel: 'Backend Lab' },
    { title: 'TypeScript 5.8 Deep Dive & Compiler Internals', channel: 'Matt Pocock' },
    { title: 'Transformer Attention Mechanism Explained from Scratch in PyTorch', channel: 'Andrej Karpathy' },
    { title: 'Designing a Custom STM32 PCB in KiCad', channel: 'Hardware Lab' },
    { title: 'Git Internals: How Commits & Trees Actually Work', channel: 'Dev Talk' },
    { title: 'C# .NET Minimal API Performance Benchmarks', channel: 'DotNet Channel' }
  ];

  for (const item of cases) {
    const res = classifyVideo(item, baseSettings);
    assert.equal(res.isTech, true, `Expected tech for "${item.title}" (score=${res.score}, reason=${res.reason})`);
  }
});

test('blocks entertainment, gaming, vlogs, music, and Shorts', () => {
  const cases = [
    { title: 'I Spent 100 Days in Minecraft Hardcore!', channel: 'GamerX' },
    { title: 'Solo Survival Wipe Day 1 - Insane Base Raid in Rust', channel: 'Welyn' },
    { title: 'Celebrity Gossip & Morning Routine Vlog', channel: 'Lifestyle Daily' },
    { title: 'Official Music Video - Summer Hits', channel: 'VEVO' },
    { title: 'Reacting to Funniest TikTok Compilation Fails', channel: 'ReactBro' },
    { title: 'Quick Coding Tip #shorts', channel: 'Fireship', url: '/shorts/abc123' },
    { title: 'Digital Marketing Strategy for Beginners', channel: 'Business Growth' } // must NOT falsely match "git" in "Digital"
  ];

  for (const item of cases) {
    const res = classifyVideo(item, baseSettings);
    assert.equal(res.isTech, false, `Expected distraction for "${item.title}" (score=${res.score}, reason=${res.reason})`);
  }
});

test('distinguishes Rust programming from Rust game', () => {
  const rustProg = classifyVideo(
    { title: 'Why We Rewrote Our Backend Service in Rust with Tokio', channel: 'Systems Daily' },
    baseSettings
  );
  assert.equal(rustProg.isTech, true);

  const rustGame = classifyVideo(
    { title: 'Rust Wipe Day PvP & Oil Rig Raid', channel: 'Spoonkid' },
    baseSettings
  );
  assert.equal(rustGame.isTech, false);
});

test('honors custom allow/block keywords and channels', () => {
  const customSettings = {
    ...baseSettings,
    customAllowKeywords: ['hyprland'],
    customAllowChannels: ['MySecretMentor'],
    customBlockKeywords: ['crypto']
  };

  assert.equal(
    classifyVideo({ title: 'My Minimal Hyprland Rice Setup', channel: 'Random' }, customSettings).isTech,
    true
  );
  assert.equal(
    classifyVideo({ title: 'Weekly Q&A Session', channel: 'MySecretMentor' }, customSettings).isTech,
    true
  );
  assert.equal(
    classifyVideo({ title: 'Python Trading Bot for Crypto', channel: 'Dev' }, customSettings).isTech,
    false
  );
});
