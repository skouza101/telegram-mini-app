'use client';

import { useState, useEffect, useRef } from 'react';
import { Page } from '@/components/Page';
import { initData, useSignal } from '@tma.js/sdk-react';
import { syncUserData, getUserData } from '@/app/actions';

// SVG Icons
const ZapIcon = () => (<svg className="nav-icon" viewBox="0 0 24 24"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>);
const RocketIcon = () => (<svg className="nav-icon" viewBox="0 0 24 24"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2l.5-.5m10.5-10c-2.5-2.5-6-2.5-8.5 0l-5 5c-2.5 2.5-2.5 6 0 8.5l.5.5c2.5 2.5 6 2.5 8.5 0l5-5c2.5-2.5 2.5-6 0-8.5l-.5-.5z"/></svg>);
const TrophyIcon = () => (<svg className="nav-icon" viewBox="0 0 24 24"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6m12 5h1.5a2.5 2.5 0 0 0 0-5H18m-6 13v-5m-4 5h8M8 4h8v5a4 4 0 0 1-8 0V4z"/></svg>);
const CoinIcon = () => (<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>);

type FloatingNumber = {
  id: number;
  x: number;
  y: number;
  value: number;
};

type Upgrade = {
  id: string;
  name: string;
  desc: string;
  baseCost: number;
  costMultiplier: number;
  clickBonus: number;
  energyBonus: number;
  icon: string;
};

const UPGRADES: Upgrade[] = [
  { id: 'multitap', name: 'Multi-Tap', desc: '+1 points per tap', baseCost: 100, costMultiplier: 1.5, clickBonus: 1, energyBonus: 0, icon: '👆' },
  { id: 'energy_cap', name: 'Energy Cap', desc: '+500 Max Energy', baseCost: 200, costMultiplier: 1.6, clickBonus: 0, energyBonus: 500, icon: '🔋' },
  { id: 'neon_fingers', name: 'Neon Fingers', desc: '+5 points per tap', baseCost: 1000, costMultiplier: 1.8, clickBonus: 5, energyBonus: 0, icon: '⚡' },
];

export default function Home() {
  const tgUser = useSignal(initData.user);
  const telegramId = tgUser?.id.toString() || 'dev-user';
  const username = tgUser?.username || 'Guest';

  const [activeTab, setActiveTab] = useState<'tap' | 'upgrades' | 'leaderboard'>('tap');
  const [score, setScore] = useState(0);
  const [energy, setEnergy] = useState(1000);
  const [maxEnergy, setMaxEnergy] = useState(1000);
  const [clickValue, setClickValue] = useState(1);
  const [floatingNumbers, setFloatingNumbers] = useState<FloatingNumber[]>([]);
  const [isPressed, setIsPressed] = useState(false);
  const [upgradeLevels, setUpgradeLevels] = useState<Record<string, number>>({});
  const [isLoaded, setIsLoaded] = useState(false);
  
  const tapRef = useRef<HTMLDivElement>(null);
  const floatIdRef = useRef(0);

  // Load from DB
  useEffect(() => {
    async function fetchDB() {
      const res = await getUserData(telegramId);
      if (res.success && res.user) {
        setScore(res.user.score);
        setEnergy(res.user.energy);
        setMaxEnergy(res.user.maxEnergy);
        setClickValue(res.user.clickValue);
        try {
          setUpgradeLevels(JSON.parse(res.user.upgradeLevels));
        } catch (e) {}
      }
      setIsLoaded(true);
    }
    fetchDB();
  }, [telegramId]);

  // Save to DB every 5 seconds
  useEffect(() => {
    if (!isLoaded) return;
    const interval = setInterval(() => {
      syncUserData(telegramId, username, score, Math.floor(energy), maxEnergy, clickValue, JSON.stringify(upgradeLevels));
    }, 5000);
    return () => clearInterval(interval);
  }, [isLoaded, telegramId, username, score, energy, maxEnergy, clickValue, upgradeLevels]);

  // Energy Recharge
  useEffect(() => {
    if (!isLoaded) return;
    const interval = setInterval(() => {
      setEnergy(prev => Math.min(prev + 5, maxEnergy));
    }, 1000);
    return () => clearInterval(interval);
  }, [isLoaded, maxEnergy]);

  const handleTap = (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    if (!isLoaded || energy < clickValue) return;

    let touches: Array<{clientX: number, clientY: number}> = [];
    
    if ('touches' in e) {
      for (let i = 0; i < (e as React.TouchEvent).touches.length; i++) {
        touches.push({ clientX: (e as React.TouchEvent).touches[i].clientX, clientY: (e as React.TouchEvent).touches[i].clientY });
      }
    } else {
      touches = [{ clientX: (e as React.MouseEvent).clientX, clientY: (e as React.MouseEvent).clientY }];
    }

    let tapsAllowed = Math.floor(energy / clickValue);
    let actualTaps = Math.min(touches.length, tapsAllowed);
    
    if (actualTaps === 0) return;

    if (typeof window !== 'undefined' && (window as any).Telegram?.WebApp?.HapticFeedback) {
      (window as any).Telegram.WebApp.HapticFeedback.impactOccurred('light');
    }

    setScore(prev => prev + (clickValue * actualTaps));
    setEnergy(prev => prev - (clickValue * actualTaps));
    setIsPressed(true);
    setTimeout(() => setIsPressed(false), 100);

    const newFloats = touches.slice(0, actualTaps).map(t => {
      let rect = tapRef.current?.getBoundingClientRect();
      let x = t.clientX;
      let y = t.clientY;
      if (rect) {
        x = x - rect.left;
        y = y - rect.top;
      }
      return { id: floatIdRef.current++, x, y, value: clickValue };
    });

    setFloatingNumbers(prev => [...prev, ...newFloats]);
    setTimeout(() => {
      setFloatingNumbers(prev => prev.filter(f => !newFloats.map(n => n.id).includes(f.id)));
    }, 800);
  };

  const buyUpgrade = (u: Upgrade) => {
    if (!isLoaded) return;
    const level = upgradeLevels[u.id] || 0;
    const cost = Math.floor(u.baseCost * Math.pow(u.costMultiplier, level));
    if (score >= cost) {
      setScore(prev => prev - cost);
      setUpgradeLevels(prev => ({ ...prev, [u.id]: level + 1 }));
      setClickValue(prev => prev + u.clickBonus);
      if (u.energyBonus) {
        setMaxEnergy(prev => prev + u.energyBonus);
        setEnergy(prev => prev + u.energyBonus);
      }
      if (typeof window !== 'undefined' && (window as any).Telegram?.WebApp?.HapticFeedback) {
        (window as any).Telegram.WebApp.HapticFeedback.notificationOccurred('success');
      }
      // Force sync immediately on purchase
      syncUserData(telegramId, username, score - cost, Math.floor(energy), maxEnergy + u.energyBonus, clickValue + u.clickBonus, JSON.stringify({ ...upgradeLevels, [u.id]: level + 1 }));
    } else {
      if (typeof window !== 'undefined' && (window as any).Telegram?.WebApp?.HapticFeedback) {
        (window as any).Telegram.WebApp.HapticFeedback.notificationOccurred('error');
      }
    }
  };

  return (
    <Page back={false}>
      <div className="app-container">
        {!isLoaded ? (
          <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: 'var(--neon-cyan)'}}>
            Initializing Database...
          </div>
        ) : (
          <>
            <div className="header-score">
              <CoinIcon /> <span className="neon-text-cyan">{score.toLocaleString()}</span>
            </div>

            {activeTab === 'tap' && (
              <>
                <div className="tap-area-wrapper">
                  <div 
                    ref={tapRef}
                    className={`tap-button ${isPressed ? 'is-pressed' : ''}`}
                    onTouchStart={handleTap}
                    onMouseDown={handleTap}
                  >
                    <div className="tap-glow-ring"></div>
                    ⚡
                    {floatingNumbers.map(f => (
                      <div key={f.id} className="floating-number" style={{ left: f.x, top: f.y }}>
                        +{f.value}
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="energy-section">
                  <div className="energy-header">
                    <span>Energy</span>
                    <span className="neon-text-cyan">{Math.floor(energy)} / {maxEnergy}</span>
                  </div>
                  <div className="energy-bar-container">
                    <div className="energy-bar-fill" style={{ width: `${(energy / maxEnergy) * 100}%` }}></div>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'upgrades' && (
              <div style={{ padding: '0 10px' }}>
                <h2 className="page-title neon-text-pink">Upgrades</h2>
                {UPGRADES.map(u => {
                  const level = upgradeLevels[u.id] || 0;
                  const cost = Math.floor(u.baseCost * Math.pow(u.costMultiplier, level));
                  const canAfford = score >= cost;
                  return (
                    <div key={u.id} className="upgrade-card glass-panel" onClick={() => buyUpgrade(u)} style={{ opacity: canAfford ? 1 : 0.6 }}>
                      <div className="upgrade-icon-bg">{u.icon}</div>
                      <div className="upgrade-details">
                        <div className="upgrade-title">{u.name}</div>
                        <div className="upgrade-desc">{u.desc}</div>
                        <div className={`upgrade-cost ${canAfford ? 'neon-text-cyan' : ''}`}>
                          <CoinIcon /> {cost.toLocaleString()}
                        </div>
                      </div>
                      <div className="upgrade-level">Lvl {level}</div>
                    </div>
                  )
                })}
              </div>
            )}

            {activeTab === 'leaderboard' && (
              <div style={{ padding: '0 10px' }}>
                <h2 className="page-title neon-text-cyan">Top Hackers</h2>
                <div className="glass-panel" style={{ padding: 10 }}>
                  <div className="leaderboard-item">
                    <div className="rank rank-1">1</div>
                    <div className="player-avatar">N</div>
                    <div className="player-info">
                      <div className="player-name">Neo</div>
                      <div className="player-score">9,999,999</div>
                    </div>
                  </div>
                  <div className="leaderboard-item">
                    <div className="rank rank-2">2</div>
                    <div className="player-avatar">T</div>
                    <div className="player-info">
                      <div className="player-name">Trinity</div>
                      <div className="player-score">8,542,100</div>
                    </div>
                  </div>
                  <div className="leaderboard-item">
                    <div className="rank rank-3">3</div>
                    <div className="player-avatar">M</div>
                    <div className="player-info">
                      <div className="player-name">Morpheus</div>
                      <div className="player-score">7,102,000</div>
                    </div>
                  </div>
                  <div className="leaderboard-item">
                    <div className="rank">4</div>
                    <div className="player-avatar" style={{ background: 'linear-gradient(135deg, #ff007a, #9d00ff)' }}>{username.charAt(0).toUpperCase()}</div>
                    <div className="player-info">
                      <div className="player-name">{username} (You)</div>
                      <div className="player-score">{score.toLocaleString()}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        <div className="bottom-nav">
          <div className={`nav-item ${activeTab === 'tap' ? 'active' : ''}`} onClick={() => setActiveTab('tap')}>
            <ZapIcon />
            Tap
          </div>
          <div className={`nav-item ${activeTab === 'upgrades' ? 'active' : ''}`} onClick={() => setActiveTab('upgrades')}>
            <RocketIcon />
            Upgrades
          </div>
          <div className={`nav-item ${activeTab === 'leaderboard' ? 'active' : ''}`} onClick={() => setActiveTab('leaderboard')}>
            <TrophyIcon />
            Ranks
          </div>
        </div>
      </div>
    </Page>
  );
}
