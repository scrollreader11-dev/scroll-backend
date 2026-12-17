/* Scrolls Casino v2: the game list. Shared by the world (labels, colours) and the game panels.
   kind: 'instant' = one bet, one result; 'steps' = you make choices and can cash out. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var C2 = root.C2 = root.C2 || {};
  C2.GAMES = {
    // ---- tables (a dealer runs them)
    blackjack:   { name: 'Blackjack', icon: '🂡', color: '#2bd576', kind: 'steps', where: 'Main Floor', desc: 'Beat the dealer to 21 without going bust.' },
    roulette:    { name: 'Roulette', icon: '🎯', color: '#e63946', kind: 'instant', where: 'Main Floor', desc: 'Red or black, odd or even, or one lucky number for 35 to 1.' },
    baccarat:    { name: 'Baccarat', icon: '🂡', color: '#2bd576', kind: 'instant', where: 'Main Floor', desc: 'Bet on Player, Banker or a Tie. Closest to 9 wins.' },
    craps:       { name: 'Craps', icon: '🎲', color: '#3a86ff', kind: 'instant', where: 'Main Floor', desc: 'Pass, Field or Any Seven. Throw the dice across the felt.' },
    sicbo:       { name: 'Sic Bo', icon: '🎲', color: '#ff4fd8', kind: 'instant', where: 'Main Floor', desc: 'Three dice under a cup: Big, Small, a total or triples.' },
    dragontiger: { name: 'Dragon Tiger', icon: '🐉', color: '#ff5c6c', kind: 'instant', where: 'Main Floor', desc: 'One card each for Dragon and Tiger. Higher card wins.' },
    war:         { name: 'Casino War', icon: '⚔️', color: '#94d82d', kind: 'steps', where: 'Main Floor', desc: 'Your card against the dealer\'s. On a tie, go to war.' },
    threecard:   { name: 'Three Card Poker', icon: '🃏', color: '#22b8cf', kind: 'steps', where: 'Main Floor', desc: 'Three cards each. Play or fold, beat the dealer\'s hand.' },
    reddog:      { name: 'Red Dog', icon: '🐕', color: '#e0b04a', kind: 'steps', where: 'Main Floor', desc: 'Two cards show a spread. Bet the third lands between them.' },
    andarbahar:  { name: 'Andar Bahar', icon: '🔀', color: '#b185ff', kind: 'instant', where: 'Main Floor', desc: 'A joker card is turned. Which side will match it first?' },
    highcard:    { name: 'High Card Showdown', icon: '👑', color: '#ffd166', kind: 'instant', where: 'VIP Lounge', vip: true, desc: 'VIP only. Your card against the house, double or nothing.' },
    moneywheel:  { name: 'Money Wheel', icon: '🎡', color: '#ffd166', kind: 'instant', where: 'Main Floor', desc: 'Pick a number on the giant wheel. Up to 40×.' },
    // ---- slots
    neon7s:      { name: 'Neon 7s', short: 'Neon 7s', icon: '7️⃣', color: '#ff4fd8', kind: 'instant', where: 'Slot Hall', desc: '5 reels, 10 lines of neon. Three 7s pays big.' },
    pharaoh:     { name: "Pharaoh's Gold", short: 'Pharaoh', icon: '🏺', color: '#ffd166', kind: 'instant', where: 'Slot Hall', desc: 'Scarabs, eyes and pyramids. Free spins on three tombs.' },
    fruitfrenzy: { name: 'Fruit Frenzy', short: 'Fruit', icon: '🍒', color: '#2bd576', kind: 'instant', where: 'Slot Hall', desc: 'Classic three-reel fruit machine.' },
    sharkbite:   { name: 'Shark Bite', short: 'Shark', icon: '🦈', color: '#3a86ff', kind: 'instant', where: 'Slot Hall', desc: 'Underwater reels. Sharks are wild and eat the small fish.' },
    goldrush:    { name: 'Gold Rush', short: 'Gold Rush', icon: '💰', color: '#ffd166', kind: 'instant', where: 'VIP Lounge', vip: true, desc: 'VIP slot with a growing jackpot.' },
    // ---- slot hall extras
    keno:        { name: 'Keno', icon: '🔢', color: '#46d3ff', kind: 'instant', where: 'Slot Hall', desc: 'Pick up to 10 numbers from 40. 10 balls are drawn.' },
    scratch:     { name: 'Scratch Cards', short: 'Scratch', icon: '🎫', color: '#ffd166', kind: 'instant', where: 'Slot Hall', desc: 'Scratch off three tiers of tickets. Match three to win.' },
    bingo:       { name: 'Speed Bingo', short: 'Bingo', icon: '🅱️', color: '#ff6b3d', kind: 'instant', where: 'Slot Hall', desc: '30 balls, one card. A line, two lines or a full house.' },
    pachinko:    { name: 'Pachinko', icon: '⚪', color: '#d6336c', kind: 'instant', where: 'Slot Hall', desc: 'Fire a ball through the pins into a pocket.' },
    videopoker:  { name: 'Video Poker', short: 'V. Poker', icon: '🎰', color: '#ff4fd8', kind: 'steps', where: 'Poker Room', desc: 'Jacks or Better. Hold the cards you want and draw.' },
    // ---- theatre
    derby:       { name: 'Derby', icon: '🏇', color: '#8fd3ff', kind: 'instant', where: 'The Theatre', desc: 'Six horses on the big screen. Pick the winner.' },
    penalty:     { name: 'Penalty Shootout', short: 'Penalty', icon: '⚽', color: '#c9a2ff', kind: 'steps', where: 'The Theatre', desc: 'Pick a corner. Every goal raises the multiplier.' },
    // ---- VIP
    vaultcrack:  { name: 'Crack the Vault', short: 'Vault', icon: '🔐', color: '#ffd166', kind: 'steps', where: 'VIP Lounge', vip: true, desc: 'VIP only. Guess the dial numbers before the alarm.' },
    // ---- arcade
    claw:        { name: 'Claw Machine', short: 'Claw', icon: '🧸', color: '#ff4fd8', kind: 'instant', where: 'The Arcade', desc: 'Drop the claw. Grab a prize worth up to 25×.' },
    coinpusher:  { name: 'Coin Pusher', short: 'Pusher', icon: '🪙', color: '#ffd166', kind: 'instant', where: 'The Arcade', desc: 'Drop coins onto the shelf and watch them tumble.' },
    darts:       { name: 'Darts', icon: '🎯', color: '#ff5c6c', kind: 'instant', where: 'The Arcade', desc: 'Three darts. Bullseye pays 20×.' },
    balloon:     { name: 'Balloon Pump', short: 'Balloon', icon: '🎈', color: '#ff6b3d', kind: 'steps', where: 'The Arcade', desc: 'Pump it up. Cash out before it pops.' },
    chicken:     { name: 'Chicken Cross', short: 'Chicken', icon: '🐔', color: '#ffe14f', kind: 'steps', where: 'The Arcade', desc: 'Hop across the lanes. Each lane pays more, cars end the run.' },
    cups:        { name: 'Cups', icon: '🥤', color: '#4fffe0', kind: 'instant', where: 'The Arcade', desc: 'Watch the shuffle. Which cup hides the ball?' },
    treasure:    { name: 'Treasure Dig', short: 'Dig', icon: '⛏️', color: '#e0b04a', kind: 'steps', where: 'The Arcade', desc: 'Dig a 5×5 beach. Find gold, avoid crabs.' },
    rps:         { name: 'Rock Paper Scissors', short: 'RPS', icon: '✊', color: '#7b5cff', kind: 'steps', where: 'The Arcade', desc: 'Beat the bot. Win streaks multiply your bet.' },
    diamonds:    { name: 'Diamonds', icon: '💎', color: '#4fffe0', kind: 'instant', where: 'The Arcade', desc: 'Five gems. Pairs, three and four of a kind pay.' },
    ladder:      { name: 'Ladder Climb', short: 'Ladder', icon: '🪜', color: '#94d82d', kind: 'steps', where: 'The Arcade', desc: 'Climb rung by rung. Snakes knock you off.' },
    lucky7:      { name: 'Lucky 7', icon: '🍀', color: '#2bd576', kind: 'instant', where: 'The Arcade', desc: 'Two dice: under 7, exactly 7, or over 7.' },
    skeeball:    { name: 'Skee-Ball', short: 'Skee', icon: '🎳', color: '#ff9f1c', kind: 'instant', where: 'The Arcade', desc: 'Roll three balls up the ramp. The 100 hole pays 25x.' },
    pinata:      { name: 'Piñata Smash', short: 'Piñata', icon: '🪅', color: '#ff4fa3', kind: 'steps', where: 'The Theatre', desc: 'Swing at the piñata. Every hit pays more until it bursts.' },
    hotdice:     { name: 'Hot Dice', icon: '🔥', color: '#ff6b3d', kind: 'steps', where: 'The Arcade', desc: 'Roll and keep rolling. A double cools you off.' }
  };
  C2.GAME_IDS = Object.keys(C2.GAMES);
  if (typeof module !== 'undefined') module.exports = C2.GAMES;
})();
