# Design Document

## Overview

This design implements three quality-of-life improvements: accelerated early-game progression through reduced experience requirements for levels 1-4, enhanced hit feedback with screen shake and visual effects, and a persistent high score system with player name entry and leaderboard display.

## Architecture

### Experience Scaling System
- Modify the existing level-up calculation to use reduced thresholds for levels 1-4
- Maintain standard exponential scaling for level 5 and beyond

### Hit Feedback System
- Extend existing screen shake system
- Add player invulnerability frames
- Add player visual feedback (flash/blink effect)
- Integrate with existing particle system

### High Score System
- **HighScoreManager**: Handles score persistence and retrieval
- **NameEntryUI**: Modal for player name input
- **LeaderboardUI**: Display component for high scores

## Components and Interfaces

### Modified Experience System

```javascript
function levelUp() {
    game.level++;
    game.exp -= game.expToNext;
    
    // Reduced thresholds for early levels
    if (game.level === 2) {
        game.expToNext = 50;  // Reduced from ~150
    } else if (game.level === 3) {
        game.expToNext = 75;  // Reduced from ~225
    } else if (game.level === 4) {
        game.expToNext = 100; // Reduced from ~340
    } else if (game.level === 5) {
        game.expToNext = 150; // Reduced from ~510
    } else {
        // Standard formula for level 6+
        game.expToNext = Math.floor(CONFIG.levelUp.expBase * Math.pow(CONFIG.levelUp.expMultiplier, game.level - 1));
    }
    
    // Check for boss spawn
    if (BossManager.shouldSpawnBoss(game.level)) {
        BossManager.spawnBoss(game.level);
    }
    
    showLevelUpModal();
    updateUI();
}
```

### Enhanced Hit Feedback

```javascript
// Add to game state
const game = {
    // ... existing properties
    invulnerable: false,
    invulnerabilityFrames: 0,
    playerFlash: 0
};

function hitPlayer() {
    // Check invulnerability
    if (game.invulnerable) return;
    
    game.lives--;
    updateUI();
    
    // Trigger screen shake (stronger than before)
    triggerScreenShake(15, 30);
    
    // Create hit particles
    createHitParticles(player.x, player.y);
    
    // Set invulnerability
    game.invulnerable = true;
    game.invulnerabilityFrames = 90; // 1.5 seconds at 60fps
    
    // Trigger player flash effect
    game.playerFlash = 30; // Flash for 0.5 seconds
    
    // Play damage sound (if audio implemented)
    // playSound('hit');
    
    if (game.lives <= 0) {
        gameOver();
    }
}

function updatePlayer() {
    const speed = player.speed * player.stats.moveSpeed;
    
    if (game.keys['w']) player.y -= speed;
    if (game.keys['s']) player.y += speed;
    if (game.keys['a']) player.x -= speed;
    if (game.keys['d']) player.x += speed;
    
    // Update invulnerability
    if (game.invulnerable) {
        game.invulnerabilityFrames--;
        if (game.invulnerabilityFrames <= 0) {
            game.invulnerable = false;
        }
    }
    
    // Update flash effect
    if (game.playerFlash > 0) {
        game.playerFlash--;
    }
}

// Modify player rendering to show flash effect
function renderPlayer() {
    const ctx = game.ctx;
    
    // Skip rendering every other frame during flash for blink effect
    if (game.playerFlash > 0 && Math.floor(game.playerFlash / 5) % 2 === 0) {
        return; // Don't render (creates blink effect)
    }
    
    if (game.imageLoaded) {
        ctx.drawImage(game.playerImage, player.x - player.size / 2, player.y - player.size / 2, player.size, player.size);
    } else {
        ctx.fillStyle = '#790ECB';
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.size / 2, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#9d3ee8';
        ctx.lineWidth = 3;
        ctx.stroke();
    }
    
    // Draw invulnerability indicator
    if (game.invulnerable) {
        ctx.strokeStyle = 'rgba(121, 14, 203, 0.5)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.size / 2 + 5, 0, Math.PI * 2);
        ctx.stroke();
    }
}
```

### High Score System

```javascript
const HighScoreManager = {
    storageKey: 'kiroSurvivorsHighScores',
    
    saveScore(name, score, level) {
        const scores = this.getScores();
        scores.push({
            name: name,
            score: score,
            level: level,
            date: new Date().toISOString()
        });
        
        // Sort by score descending
        scores.sort((a, b) => b.score - a.score);
        
        // Keep only top 10
        const top10 = scores.slice(0, 10);
        
        localStorage.setItem(this.storageKey, JSON.stringify(top10));
        
        return top10;
    },
    
    getScores() {
        try {
            const data = localStorage.getItem(this.storageKey);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Failed to load high scores:', e);
            return [];
        }
    },
    
    isHighScore(score) {
        const scores = this.getScores();
        return scores.length < 10 || score > scores[scores.length - 1].score;
    }
};
```

### Name Entry UI

```html
<!-- Add to index.html -->
<div id="nameEntryModal">
    <h2>NEW HIGH SCORE!</h2>
    <p>Enter your name:</p>
    <input type="text" id="playerNameInput" maxlength="20" placeholder="Your Name" />
    <button id="submitNameBtn">Submit</button>
</div>
```

### Leaderboard Display

```javascript
function displayHighScores(currentScore = null) {
    const scores = HighScoreManager.getScores();
    const container = document.getElementById('highScoresList');
    container.innerHTML = '';
    
    if (scores.length === 0) {
        container.innerHTML = '<p class="no-scores">No high scores yet. Be the first!</p>';
        return;
    }
    
    scores.forEach((entry, index) => {
        const isCurrentScore = currentScore && entry.score === currentScore;
        const div = document.createElement('div');
        div.className = 'high-score-entry' + (isCurrentScore ? ' current-score' : '');
        div.innerHTML = `
            <span class="rank">#${index + 1}</span>
            <span class="name">${entry.name}</span>
            <span class="score">${entry.score}</span>
            <span class="level">Lv ${entry.level}</span>
        `;
        container.appendChild(div);
    });
}
```

## Data Models

### High Score Entry

```javascript
{
    name: string,      // Player name (max 20 characters)
    score: number,     // Final score
    level: number,     // Level reached
    date: string       // ISO timestamp
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Property 1: Early level experience reduction
*For any* level from 1 to 4, the experience required to reach the next level should be less than the standard formula would calculate
**Validates: Requirements 1.1, 1.2, 1.3, 1.4**

Property 2: Standard scaling after level 5
*For any* level 5 or higher, the experience required should follow the standard exponential scaling formula
**Validates: Requirements 1.5**

Property 3: Invulnerability after hit
*For any* player hit event, the player should be invulnerable for a fixed duration preventing additional damage
**Validates: Requirements 2.5**

Property 4: Hit feedback presence
*For any* player damage event, screen shake, particles, and visual flash effects should all be triggered
**Validates: Requirements 2.1, 2.2, 2.3**

Property 5: High score persistence
*For any* saved high score, retrieving scores from storage should include that score with all its properties intact
**Validates: Requirements 3.2**

Property 6: Leaderboard sorting
*For any* set of high scores, the displayed leaderboard should be sorted by score in descending order
**Validates: Requirements 4.2**

Property 7: Top 10 limit
*For any* high score list, the system should store and display at most 10 entries
**Validates: Requirements 4.3**

## Error Handling

### Experience System Errors
- **Invalid level**: Clamp level to valid range [1, Infinity)
- **Negative experience**: Reset to 0 if experience becomes negative

### Hit Feedback Errors
- **Invulnerability overflow**: Cap invulnerability frames at reasonable maximum
- **Missing particle system**: Gracefully skip particle effects if system unavailable

### High Score System Errors
- **LocalStorage unavailable**: Display warning and continue without persistence
- **Corrupted data**: Clear corrupted data and start fresh
- **Empty name**: Use default name "Anonymous" if player submits empty string
- **Invalid score values**: Validate score and level are positive numbers before saving

## Testing Strategy

### Unit Testing

- Test experience thresholds for levels 1-5 match expected values
- Test invulnerability prevents damage during active frames
- Test high score sorting with various score combinations
- Test top 10 limit with more than 10 scores
- Test localStorage save/load with valid and invalid data

### Property-Based Testing

Property tests should use fast-check library with minimum 100 iterations per test.

### Integration Testing

- Test complete hit sequence: collision → feedback → invulnerability → recovery
- Test complete high score flow: game over → name entry → save → display
- Test level progression from 1 to 10 with experience tracking

## Implementation Notes

### Experience Curve Tuning

The reduced early-game thresholds are:
- Level 1→2: 50 XP (was ~150)
- Level 2→3: 75 XP (was ~225)
- Level 3→4: 100 XP (was ~340)
- Level 4→5: 150 XP (was ~510)

This gets players to their first boss (level 5) approximately 3x faster.

### Invulnerability Duration

90 frames (1.5 seconds at 60fps) provides enough time for the player to react and reposition without feeling too forgiving.

### Visual Flash Effect

The blink effect alternates visibility every 5 frames, creating a clear visual indicator of invulnerability.

### High Score Storage

Using localStorage provides persistence without requiring a backend. Data is stored as JSON for easy serialization.
