import { useEffect, useRef, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { isEmojiOnlyMessage } from '../shared/chatUtils';
import { formatRank } from '../shared/handEvaluator';
import {
  resolvePlayerAvatarProfile,
  type ResolvedPlayerAvatarProfile,
} from '../shared/playerProfile';
import type { Card, ChatMessage, ClientPlayerView } from '../shared/types';
import type { AvatarImpactEvent } from '../utils/avatarImpactFx';
import { AvatarAchievementShowcase } from './AchievementBadge';
import { AvatarImpactBubbleCanvas } from './AvatarImpactBubbleCanvas';
import { ChipStackVisual2D } from './ChipStack2D';
import { PlayerAvatar } from './PlayerAvatar';
import './SeatNode.css';

export interface SeatNudgeFx {
  id: string;
  message: string;
}

interface SeatNodeProps {
  player: ClientPlayerView;
  isSelf: boolean;
  isTurn: boolean;
  isDealer: boolean;
  isSmallBlind: boolean;
  isBigBlind: boolean;
  isWinner: boolean;
  winAmount?: number;
  highlightedCards: Card[];
  secondsRemaining: number | null;
  turnTimeoutSec?: number;
  tableMode?: '2d' | '3d';
  seatSide?: 'left' | 'right' | 'top' | 'bottom';
  chatBubble?: ChatMessage | null;
  impactFx?: AvatarImpactEvent | null;
  nudgeFx?: SeatNudgeFx | null;
  isNewlyJoined?: boolean;
  compact?: boolean;
  canRemoveBot?: boolean;
  syncedProfile?: ResolvedPlayerAvatarProfile | null;
  onRemoveBot?: (botId: string) => void;
  onNudgePlayer?: (playerId: string) => void;
  onInspectPlayer?: (playerId: string) => void;
  onOpenAchievements?: () => void;
  onOpenChat: () => void;
}

const SUITS = { spades: '♠', clubs: '♣', hearts: '♥', diamonds: '♦' };
const SUIT_NAMES = { spades: '黑桃', clubs: '梅花', hearts: '红桃', diamonds: '方片' };
const formatChips = new Intl.NumberFormat('zh-CN');

function cardLabel(card: Card) {
  if (card.joker) return card.joker === 'big' ? '大王' : '小王';
  return SUIT_NAMES[card.suit] + formatRank(card.rank);
}

export function SeatNode({
  onOpenChat, player, isSelf, isTurn, isDealer, isSmallBlind, isBigBlind, isWinner, winAmount,
  highlightedCards, secondsRemaining, turnTimeoutSec = 30, tableMode = '2d',
  seatSide = isSelf ? 'bottom' : 'top', chatBubble, impactFx, nudgeFx,
  isNewlyJoined, compact, canRemoveBot, syncedProfile, onRemoveBot, onNudgePlayer,
  onInspectPlayer, onOpenAchievements,
}: SeatNodeProps) {
  const profile = syncedProfile ?? resolvePlayerAvatarProfile(player, []);
  const clickTimer = useRef<number | undefined>(undefined);
  const [impactPulse, setImpactPulse] = useState(0);
  useEffect(() => () => window.clearTimeout(clickTimer.current), []);

  const inspect = () => {
    if (onInspectPlayer) onInspectPlayer(player.id);
    else if (isSelf) onOpenAchievements?.();
  };

  const folded = player.inHand && player.folded && !isWinner;
  const offline = !player.connected && !player.isBot;
  const timer = isTurn && turnTimeoutSec > 0 ? secondsRemaining : null;
  const state = isTurn ? 'turn' : isWinner ? 'winner' : folded ? 'folded' : 'idle';
  let status = player.lastActionLabel || (player.inHand ? '在局' : '待发牌');
  if (offline) status = '离线';
  if (player.allIn) status = '全下';
  if (folded) status = '已弃牌';
  if (isWinner) status = winAmount ? `赢 +${formatChips.format(winAmount)}` : '赢池';
  if (isTurn) status = isSelf ? '轮到你' : '行动中';

  const faces = player.holeCards ?? [];
  const showCards = tableMode === '2d' && (faces.length > 0 || (player.inHand && !folded && player.cardCount > 0));
  const showBet = player.currentBet > 0;
  const category = !isSelf && faces.length > 0 && player.handEvaluation?.categoryName;
  const chips = formatChips.format(player.chips);

  return (
    <div
      className="seat-node" data-testid={`seat-${player.id}`}
      data-self={isSelf || undefined} data-side={seatSide} data-state={state}
      data-compact={compact || undefined} data-entering={isNewlyJoined || undefined}
      data-media={tableMode} data-speaking={Boolean(chatBubble || nudgeFx) || undefined}
      data-urgent={timer !== null && timer <= 5 || undefined}
    >
      <div className="seat-node__plate" data-seat-anchor={player.id} data-folded={folded || undefined}>
        <div className="seat-node__identity">
          <div className="seat-node__portrait">
            <AvatarImpactBubbleCanvas event={impactFx ?? null} playerId={player.id}
              placement={isSelf ? 'self' : 'opponent'} interactiveNonce={impactPulse} />
            <button type="button" className="seat-node__avatar"
              data-testid={`${isSelf ? 'profile' : 'nudge'}-avatar-${player.id}`}
              title={isSelf ? '查看我的档案与成就' : `查看 ${player.name} 的档案与成就 · 双击提醒`}
              aria-label={isSelf ? `查看 ${player.name} 的档案与成就` : `单击查看 ${player.name} 档案与成就，双击提醒`}
              onMouseEnter={() => { if (impactFx) setImpactPulse(n => n + 1); }}
              onClick={event => {
                if (impactFx) setImpactPulse(n => n + 1);
                window.clearTimeout(clickTimer.current);
                if (isSelf || event.detail === 0) inspect();
                else clickTimer.current = window.setTimeout(inspect, 220);
              }}
              onDoubleClick={isSelf ? undefined : () => {
                window.clearTimeout(clickTimer.current);
                onNudgePlayer?.(player.id);
              }}
            >
              <PlayerAvatar name={player.name} avatar={profile.avatar} isBot={player.isBot} size="xs" rankTier={profile.rankTier}
                showRankAura={!folded} className="seat-node__image" />
            </button>
            {profile.equippedAchievement && (
              <AvatarAchievementShowcase equippedAchievement={profile.equippedAchievement}
                achievementDates={profile.achievementDates} size="xs"
                onOpenAchievements={inspect} className="seat-node__medal"
                tooltipPlacement={seatSide === 'bottom' ? 'top' : 'bottom'} />
            )}
          </div>
          <span className="seat-node__name" title={player.name}>{player.name}</span>
          <span className="seat-node__stack" title={`筹码 ${chips}`} aria-label={`筹码 ${chips}`}>
            <i className="seat-node__chip" aria-hidden="true" />{chips}
          </span>
        </div>

        <div className="seat-node__footer">
          <span className="seat-node__status" title={status}>
            {isTurn && <i aria-hidden="true" className="seat-node__turn-dot" />}
            {status}
          </span>
          {timer !== null && <span className="seat-node__seconds" aria-label={`剩余 ${timer} 秒`}>{timer}s</span>}
          <div className="seat-node__roles">
            {isDealer && <span title="庄位" aria-label="庄位" data-testid={`badge-dealer-${player.id}`}>D</span>}
            {isSmallBlind && <span title="小盲" aria-label="小盲" data-testid={`badge-sb-${player.id}`}>SB</span>}
            {isBigBlind && <span title="大盲" aria-label="大盲" data-testid={`badge-bb-${player.id}`}>BB</span>}
          </div>
        </div>
        {(isSelf || player.isBot) && (
          <span className="seat-node__kind" title={isSelf ? '我的座位' : '电脑陪练'}>{isSelf ? '我' : 'AI'}</span>
        )}
        {canRemoveBot && player.isBot && onRemoveBot && (
          <button className="seat-node__remove" type="button" title={`移除陪练 ${player.name}`}
            aria-label={`移除机器人 ${player.name}`} onClick={() => onRemoveBot(player.id)}>
            <X size={12} aria-hidden="true" />
          </button>
        )}
      </div>

      {tableMode === '3d' && faces.length > 0 && (
        <span className="sr-only" data-seat-cards={player.id}>{player.name}的手牌：{faces.map(cardLabel).join('、')}</span>
      )}
      {(showCards || showBet || category) && (
        <div className="seat-node__felt-items">
          {showCards && (
            <div className="seat-node__cards" data-seat-cards={player.id}>
              {faces.length > 0 ? faces.map((card, i) => {
                const suit = SUITS[card.suit];
                const face = card.joker ? (card.joker === 'big' ? '大王' : '小王') : formatRank(card.rank);
                const red = card.joker ? card.joker === 'big' : card.suit === 'hearts' || card.suit === 'diamonds';
                const lit = highlightedCards.some(c => c.rank === card.rank && c.suit === card.suit);
                return <span key={i} className="seat-node__card" role="img"
                  aria-label={cardLabel(card)} data-red={red || undefined}
                  data-highlighted={lit || undefined} data-folded={folded || undefined}>
                  <b>{face}</b>{!card.joker && <span>{suit}</span>}
                </span>;
              }) : Array.from({length: player.cardCount}, (_, i) => (
                <span key={i} className="seat-node__card-back" role="img" aria-label="暗牌" />
              ))}
            </div>
          )}
          {showBet && (
            <span className="seat-node__bet" title={`本轮下注 ${formatChips.format(player.currentBet)}`}>
              {tableMode === '2d' && <span className="seat-node__bet-stack"><ChipStackVisual2D amount={player.currentBet} maxLayers={3} /></span>}
              注 {formatChips.format(player.currentBet)}
            </span>
          )}
          {category && <span className="seat-node__category" data-testid={`opponent-hand-cat-${player.id}`}>{category}</span>}
        </div>
      )}

      {(chatBubble || nudgeFx) && (
        <div className="seat-node__speech" aria-live="polite" data-has-items={showCards || showBet || category ? true : undefined}>
          {chatBubble && (
            <button key={chatBubble.id} type="button" className="seat-node__bubble"
              onClick={onOpenChat} aria-label={`查看${player.name}的消息：${chatBubble.text}`}
              data-testid={`chat-bubble-${player.id}`}>
              <span className="seat-node__speaker">{player.name}</span>
              <span className="seat-node__message" data-emoji={isEmojiOnlyMessage(chatBubble.text) || undefined}>{chatBubble.text}</span>
            </button>
          )}
          {nudgeFx && <div key={nudgeFx.id} className="seat-node__nudge" role="status"
            data-testid={`nudge-bubble-${player.id}`}><BellRing size={12} aria-hidden="true" />{nudgeFx.message}</div>}
        </div>
      )}
    </div>
  );
}
