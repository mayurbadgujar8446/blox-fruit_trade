import type { WflLabel, WflResult } from './types';

/**
 * Custom Blox Fruit Trade WFL thresholds:
 *  - within ±5%   => "okey-okey"
 *  - 5% to <10%   => "Small W" / "Small L"
 *  - >= 10%       => "Big W"   / "Super L"
 */
export function evaluateTrade(giveTotal: number, receiveTotal: number): WflResult {
  const give = Math.max(0, Number(giveTotal) || 0);
  const receive = Math.max(0, Number(receiveTotal) || 0);
  const diff = receive - give;

  if (give === 0 && receive === 0) {
    return {
      giveTotal: 0,
      receiveTotal: 0,
      diff: 0,
      percent: 0,
      label: 'okey-okey',
      tone: 'fair',
      description: 'Add items to both sides to compare trade value.',
    };
  }

  if (give === 0 && receive > 0) {
    return {
      giveTotal: give,
      receiveTotal: receive,
      diff,
      percent: 100,
      label: 'Big W',
      tone: 'big-win',
      description: 'Free value — you are receiving without offering anything.',
    };
  }

  if (receive === 0 && give > 0) {
    return {
      giveTotal: give,
      receiveTotal: receive,
      diff,
      percent: -100,
      label: 'Super L',
      tone: 'super-loss',
      description: 'You are giving away value with nothing coming back.',
    };
  }

  const percent = (diff / give) * 100;
  const abs = Math.abs(percent);

  let label: WflLabel;
  let tone: WflResult['tone'];
  let description: string;

  if (abs <= 5) {
    label = 'okey-okey';
    tone = 'fair';
    description = 'Within ±5% margin — balanced trade.';
  } else if (percent > 5 && percent < 10) {
    label = 'Small W';
    tone = 'small-win';
    description = 'You gain between 5% and 10% extra value.';
  } else if (percent >= 10) {
    label = 'Big W';
    tone = 'big-win';
    description = '10%+ value advantage — strong win for you.';
  } else if (percent < -5 && percent > -10) {
    label = 'Small L';
    tone = 'small-loss';
    description = 'You lose between 5% and 10% value — ask for adds.';
  } else {
    label = 'Super L';
    tone = 'super-loss';
    description = '10%+ loss — hold off unless you really need it.';
  }

  return {
    giveTotal: give,
    receiveTotal: receive,
    diff,
    percent: Number(percent.toFixed(1)),
    label,
    tone,
    description,
  };
}

export function wflToneColor(label: WflLabel): {
  text: string;
  bg: string;
  border: string;
} {
  switch (label) {
    case 'Big W':
      return { text: 'var(--text-ink)', bg: 'rgba(144, 164, 99, 0.28)', border: '#90A463' };
    case 'Small W':
      return { text: 'var(--text-ink)', bg: 'rgba(131, 136, 47, 0.26)', border: '#83882F' };
    case 'okey-okey':
      return { text: 'var(--text-ink)', bg: 'rgba(161, 153, 28, 0.24)', border: '#A1991C' };
    case 'Small L':
      return { text: 'var(--text-ink)', bg: 'rgba(196, 152, 132, 0.30)', border: '#C49884' };
    case 'Super L':
      return { text: 'var(--text-ink)', bg: 'rgba(124, 52, 36, 0.28)', border: '#7C3424' };
  }
}
