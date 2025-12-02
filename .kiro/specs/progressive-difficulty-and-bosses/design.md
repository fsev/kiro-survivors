# Design Document

## Overview

This design implements a progressive difficulty system, boss encounters, and enhanced visual landscape for the Kiro-Survivors game. The system scales enemy attributes over time using mathematical curves, introduces tiered enemies with AWS service themes, spawns boss enemies at level milestones with unique attack patterns, and replaces the simple grid background with a rich, parallax-scrolled landscape featuring AWS-themed decorative elements.

## Architecture

The design extends the existing game architecture with the following components:

### Difficulty Scaling System
- **DifficultyManager**: Calculates scaling multipliers based on game time
- **TierSystem**: Determines enemy tier assignments and visual properties
- **SpawnController**: Manages enemy spawn rates and tier distribution

### Boss System
- **BossManager**: Handles boss spawning, lifecycle, and state management
- **AttackPatternEngine**: Executes boss attack patterns and projectile generation
- **BossProjectile**: Specialized projectile type for boss attacks

### Visual Enhancement System
- **LandscapeGenerator**: Creates and manages background landscape elements
- **ParallaxRenderer**: Renders landscape layers with depth-based scrolling
- **ThemeManager**: Applies AWS service themes to enemies and environment

## Components and Interfaces

### DifficultyManager

```javascript
const DifficultyManager = {
  // Calculate spawn rate multiplier based on game time
  getSpawnRateMultiplier(gameTimeSeconds) {
    // Returns 1.0 at start, increases to 3.0 at 10 minutes
    return Math.min(1.0 + (gameTimeSeconds / 600) * 2.0, 3.0);
  },
  
  // Calculate health multiplier based on game time
  getHealthMultiplier(gameTimeSeconds) {
    // Returns 1.0 at start, increases exponentially
    return 1.0 + Math.pow(gameTimeSeconds / 60, 1.3) * 0.5;
  },
  
  // Speed remains constant - no scaling with time
  getSpeedMultiplier(gameTimeSeconds) {
    return 1.0;
  },
  
  // Determine enemy tier based on game time
  getEnemyTier(gameTimeSeconds) {
    if (gameTimeSeconds < 120) return 'basic';
    if (gameTimeSeconds < 240) return Math.random() < 0.7 ? 'basic' : 'veteran';
    if (gameTimeSeconds < 360) return Math.random() < 0.5 ? 'veteran' : 'elite';
    return Math.random() < 0.3 ? 'elite' : 'champion';
  }
};
```

### TierSystem

```javascript
const TierSystem = {
  tiers: {
    basic: {
      color: '#ff4444',
      sizeMultiplier: 1.0,
      healthMultiplier: 1.0,
      speedMultiplier: 1.0,
      scoreValue: 10
    },
    veteran: {
      color: '#ff8844',
      sizeMultiplier: 1.2,
      healthMultiplier: 1.5,
      speedMultiplier: 1.1,
      scoreValue: 25
    },
    elite: {
      color: '#ffdd44',
      sizeMultiplier: 1.4,
      healthMultiplier: 2.5,
      speedMultiplier: 1.2,
      scoreValue: 50
    },
    champion: {
      color: '#bb44ff',
      sizeMultiplier: 1.6,
      healthMultiplier: 4.0,
      speedMultiplier: 1.3,
      scoreValue: 100
    }
  },
  
  getTierProperties(tierName) {
    return this.tiers[tierName];
  }
};
```

### AWS Theme System

```javascript
const AWSThemeManager = {
  themes: {
    lambda: { color: '#FF9900', icon: 'λ', name: 'Lambda' },
    s3: { color: '#569A31', icon: 'S3', name: 'S3' },
    ec2: { color: '#FF9900', icon: 'EC2', name: 'EC2' },
    dynamodb: { color: '#2E5F9E', icon: 'DB', name: 'DynamoDB' },
    cloudfront: { color: '#8B5CF6', icon: 'CF', name: 'CloudFront' }
  },
  
  getRandomTheme() {
    const keys = Object.keys(this.themes);
    return this.themes[keys[Math.floor(Math.random() * keys.length)]];
  }
};
```

### BossManager

```javascript
const BossManager = {
  activeBoss: null,
  bossLevel: 5,
  
  shouldSpawnBoss(level) {
    return level % 5 === 0 && level >= 5;
  },
  
  spawnBoss(level) {
    const bossTypes = ['circular', 'burst', 'wave'];
    const type = bossTypes[Math.floor(level / 5) % bossTypes.length];
    
    this.activeBoss = {
      x: player.x + 400,
      y: player.y,
      size: 80,
      health: 500 + (level * 100),
      maxHealth: 500 + (level * 100),
      speed: 1.5,
      attackType: type,
      attackCooldown: 120,
      lastAttack: 0,
      name: `AWS ${AWSThemeManager.getRandomTheme().name} Boss`,
      color: '#790ECB',
      glowIntensity: 0
    };
    
    return this.activeBoss;
  },
  
  isBossActive() {
    return this.activeBoss !== null;
  },
  
  defeatBoss() {
    this.activeBoss = null;
  }
};
```

### AttackPatternEngine

```javascript
const AttackPatternEngine = {
  // Circular spread: fires projectiles in all directions
  circularSpread(boss, projectileCount = 12) {
    const projectiles = [];
    for (let i = 0; i < projectileCount; i++) {
      const angle = (Math.PI * 2 / projectileCount) * i;
      projectiles.push({
        x: boss.x,
        y: boss.y,
        vx: Math.cos(angle) * 4,
        vy: Math.sin(angle) * 4,
        size: 15,
        damage: 1,
        lifetime: 180,
        age: 0,
        type: 'boss',
        color: '#ff0066'
      });
    }
    return projectiles;
  },
  
  // Targeted burst: fires multiple projectiles at player
  targetedBurst(boss, playerX, playerY, projectileCount = 5) {
    const projectiles = [];
    const dx = playerX - boss.x;
    const dy = playerY - boss.y;
    const baseAngle = Math.atan2(dy, dx);
    
    for (let i = 0; i < projectileCount; i++) {
      const spread = (i - Math.floor(projectileCount / 2)) * 0.2;
      const angle = baseAngle + spread;
      projectiles.push({
        x: boss.x,
        y: boss.y,
        vx: Math.cos(angle) * 5,
        vy: Math.sin(angle) * 5,
        size: 12,
        damage: 1,
        lifetime: 180,
        age: 0,
        type: 'boss',
        color: '#ff3366'
      });
    }
    return projectiles;
  },
  
  // Wave attack: creates sweeping pattern
  waveAttack(boss, waveDirection = 0) {
    const projectiles = [];
    const projectileCount = 8;
    
    for (let i = 0; i < projectileCount; i++) {
      const angle = waveDirection + (i * 0.3);
      const delay = i * 3;
      
      projectiles.push({
        x: boss.x,
        y: boss.y,
        vx: Math.cos(angle) * 4,
        vy: Math.sin(angle) * 4,
        size: 14,
        damage: 1,
        lifetime: 180,
        age: -delay,
        type: 'boss',
        color: '#ff6633'
      });
    }
    return projectiles;
  }
};
```

### LandscapeGenerator

```javascript
const LandscapeGenerator = {
  layers: {
    far: [],      // Slowest parallax
    mid: [],      // Medium parallax
    near: []      // Fastest parallax
  },
  
  generateChunk(centerX, centerY, chunkSize = 1000) {
    // Generate far layer (clouds, distant elements)
    for (let i = 0; i < 5; i++) {
      this.layers.far.push({
        x: centerX + (Math.random() - 0.5) * chunkSize,
        y: centerY + (Math.random() - 0.5) * chunkSize,
        type: 'cloud',
        size: 100 + Math.random() * 50,
        color: 'rgba(121, 14, 203, 0.1)',
        parallaxFactor: 0.3
      });
    }
    
    // Generate mid layer (terrain features)
    for (let i = 0; i < 10; i++) {
      this.layers.mid.push({
        x: centerX + (Math.random() - 0.5) * chunkSize,
        y: centerY + (Math.random() - 0.5) * chunkSize,
        type: Math.random() < 0.5 ? 'server-rack' : 'data-node',
        size: 60 + Math.random() * 40,
        color: '#2a2a3a',
        parallaxFactor: 0.6
      });
    }
    
    // Generate near layer (foreground details)
    for (let i = 0; i < 15; i++) {
      this.layers.near.push({
        x: centerX + (Math.random() - 0.5) * chunkSize,
        y: centerY + (Math.random() - 0.5) * chunkSize,
        type: 'circuit-line',
        size: 30 + Math.random() * 20,
        color: 'rgba(121, 14, 203, 0.3)',
        parallaxFactor: 0.9
      });
    }
  },
  
  cullDistantElements(cameraX, cameraY, cullDistance = 2000) {
    ['far', 'mid', 'near'].forEach(layer => {
      this.layers[layer] = this.layers[layer].filter(element => {
        const dx = element.x - cameraX;
        const dy = element.y - cameraY;
        return Math.sqrt(dx * dx + dy * dy) < cullDistance;
      });
    });
  }
};
```

## Data Models

### Enhanced Enemy Model

```javascript
{
  x: number,
  y: number,
  size: number,
  speed: number,
  health: number,
  maxHealth: number,
  tier: 'basic' | 'veteran' | 'elite' | 'champion',
  theme: {
    color: string,
    icon: string,
    name: string
  },
  baseColor: string,  // Tier color
  scoreValue: number
}
```

### Boss Model

```javascript
{
  x: number,
  y: number,
  size: number,
  speed: number,
  health: number,
  maxHealth: number,
  attackType: 'circular' | 'burst' | 'wave',
  attackCooldown: number,
  lastAttack: number,
  name: string,
  color: string,
  glowIntensity: number,
  waveDirection: number  // For wave attacks
}
```

### Boss Projectile Model

```javascript
{
  x: number,
  y: number,
  vx: number,
  vy: number,
  size: number,
  damage: number,
  lifetime: number,
  age: number,
  type: 'boss',
  color: string
}
```

### Landscape Element Model

```javascript
{
  x: number,
  y: number,
  type: 'cloud' | 'server-rack' | 'data-node' | 'circuit-line',
  size: number,
  color: string,
  parallaxFactor: number  // 0.0 to 1.0, where 1.0 moves with camera
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property Reflection

After reviewing all testable properties from the prework, several can be consolidated:

- Properties 2.2-2.5 (tier-specific rendering) can be combined into a single property that validates tier-to-visual mapping
- Properties 3.2-3.5 (theme-specific rendering) can be combined into a single property that validates theme-to-visual mapping
- Properties 6.3, 6.4, 6.5 (boss visual elements) can be combined into a comprehensive boss rendering property
- Properties 7.4 and 8.1 overlap in verifying AWS/Kiro theming and can be combined

### Correctness Properties

Property 1: Difficulty scaling monotonicity
*For any* two game time values T1 and T2 where T2 > T1, the spawn rate multiplier and health multiplier at T2 should be greater than or equal to their values at T1
**Validates: Requirements 1.1, 1.2**

Property 2: Enemy tier assignment validity
*For any* enemy spawn event, the assigned enemy tier should be one of the valid tier types (basic, veteran, elite, champion) and should be appropriate for the current game time
**Validates: Requirements 1.4**

Property 3: Tier visual mapping consistency
*For any* enemy with an assigned tier, the rendered visual properties (color, size) should match the tier's defined visual specification
**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**

Property 4: Theme assignment validity
*For any* spawned enemy, the assigned AWS service theme should be one of the valid theme types with complete theme data (color, icon, name)
**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

Property 5: Boss spawn at level milestones
*For any* player level that is a multiple of 5 and greater than or equal to 5, the system should spawn a boss enemy
**Validates: Requirements 4.1, 4.2**

Property 6: Boss spawn state management
*For any* game state where a boss is active, regular enemy spawning should be paused, and when the boss is defeated, regular spawning should resume
**Validates: Requirements 4.3, 4.4**

Property 7: Boss spawn notification
*For any* boss spawn event, a visual notification should be displayed to the player
**Validates: Requirements 4.5**

Property 8: Boss attack pattern execution
*For any* active boss enemy, attack patterns should execute at regular intervals determined by the attack cooldown value
**Validates: Requirements 5.1**

Property 9: Circular spread attack distribution
*For any* circular spread attack, projectiles should be distributed evenly in all directions (360 degrees) from the boss position
**Validates: Requirements 5.2**

Property 10: Targeted burst attack aiming
*For any* targeted burst attack, all projectiles should be aimed toward the player's position at the time of attack
**Validates: Requirements 5.3**

Property 11: Wave attack pattern formation
*For any* wave attack, projectiles should form a sweeping pattern with sequential timing offsets
**Validates: Requirements 5.4**

Property 12: Boss projectile collision damage
*For any* collision between a boss projectile and the player, the player's health should decrease by the projectile's damage value
**Validates: Requirements 5.5**

Property 13: Boss size distinction
*For any* boss enemy, the boss size should be larger than the maximum size of any regular enemy
**Validates: Requirements 6.1**

Property 14: Boss visual distinctiveness
*For any* boss enemy, the boss should have a unique color scheme, health bar, name display, and visual effect (glow/aura)
**Validates: Requirements 6.2, 6.3, 6.4, 6.5**

Property 15: Landscape element presence
*For any* background render, landscape elements should be present and should include multiple varied terrain types
**Validates: Requirements 7.1, 7.2**

Property 16: Parallax scrolling effect
*For any* camera movement, landscape elements at different depth layers should move at different rates proportional to their parallax factors
**Validates: Requirements 7.3**

Property 17: Thematic consistency
*For any* rendered landscape element, the color should be from the Kiro brand palette or AWS theme colors, and AWS-themed decorative objects should be present
**Validates: Requirements 7.4, 8.1, 8.2**

Property 18: Dynamic landscape generation
*For any* player movement to a new map area, new landscape elements should be generated to maintain visual coverage
**Validates: Requirements 7.5**

Property 19: Visual distribution variety
*For any* set of generated landscape elements, the density and distribution should show variation (not uniform spacing)
**Validates: Requirements 8.3**

Property 20: Landscape non-interference
*For any* landscape element, it should not obstruct gameplay visibility or interfere with collision detection for gameplay entities (player, enemies, projectiles)
**Validates: Requirements 8.4, 8.5**

## Error Handling

### Difficulty Scaling Errors
- **Invalid game time**: If game time is negative or NaN, default to time = 0
- **Multiplier overflow**: Cap all multipliers at reasonable maximum values to prevent game-breaking difficulty
- **Tier assignment failure**: Default to 'basic' tier if tier calculation fails

### Boss System Errors
- **Boss spawn during active boss**: Prevent multiple simultaneous bosses; queue boss spawns if needed
- **Invalid attack pattern**: Default to circular spread if attack pattern is undefined
- **Boss projectile generation failure**: Log error and continue game without crashing

### Landscape Generation Errors
- **Memory overflow from too many elements**: Implement culling system to remove distant elements
- **Invalid parallax factor**: Clamp parallax factors to range [0.0, 1.0]
- **Theme data missing**: Use fallback colors and default shapes if theme data is incomplete

### Collision Detection Errors
- **NaN position values**: Skip collision check and log warning
- **Undefined entity**: Safely handle null/undefined entities in collision checks

## Testing Strategy

### Unit Testing

Unit tests will verify specific behaviors and edge cases:

- **Difficulty scaling thresholds**: Test that veteran enemies begin spawning at exactly 2 minutes
- **Boss spawn levels**: Test boss spawning at levels 5, 10, 15, 20
- **Tier property lookup**: Test that each tier returns correct color, size, and stat multipliers
- **Theme assignment**: Test that random theme selection returns valid theme objects
- **Attack pattern projectile counts**: Test that circular spread creates expected number of projectiles
- **Parallax factor application**: Test that elements with factor 0.5 move at half camera speed
- **Collision detection edge cases**: Test collision with zero-size entities, overlapping entities
- **Landscape culling**: Test that distant elements are removed beyond cull distance

### Property-Based Testing

Property-based tests will verify universal properties across many inputs using a JavaScript PBT library (fast-check):

**Configuration**: Each property test should run a minimum of 100 iterations to ensure thorough coverage of the input space.

**Tagging**: Each property-based test must include a comment tag in this exact format:
```javascript
// **Feature: progressive-difficulty-and-bosses, Property {number}: {property_text}**
```

**Implementation**: Each correctness property listed above must be implemented as a single property-based test. The test should generate random valid inputs and verify the property holds across all generated cases.

**Test Organization**: Property tests should be placed in test files co-located with the source code using `.test.js` suffix.

### Integration Testing

Integration tests will verify system interactions:

- **Boss lifecycle**: Spawn boss → boss attacks → defeat boss → resume normal spawning
- **Difficulty progression**: Play through 5 minutes of game time and verify enemy attributes scale correctly
- **Landscape generation and culling**: Move player across large distance and verify elements generate and cull properly
- **Theme and tier combination**: Verify enemies can have any combination of tier and theme

### Visual Testing

Manual visual verification:

- Verify tier colors are visually distinct and match specifications
- Verify AWS theme icons are recognizable
- Verify boss visual effects (glow, health bar) are prominent
- Verify parallax scrolling creates sense of depth
- Verify landscape elements don't obstruct gameplay

## Performance Considerations

### Optimization Strategies

1. **Landscape Element Culling**: Remove elements beyond 2000 units from camera to limit memory usage
2. **Projectile Pooling**: Reuse projectile objects instead of creating new ones each frame
3. **Render Batching**: Group landscape elements by type and render in batches
4. **Spatial Partitioning**: Use grid-based spatial partitioning for collision detection to reduce O(n²) checks
5. **Throttled Generation**: Generate landscape elements in chunks rather than all at once

### Performance Targets

- Maintain 60 FPS with 100+ enemies on screen
- Landscape rendering should add < 5ms per frame
- Boss attack patterns should generate projectiles in < 2ms
- Collision detection should complete in < 10ms per frame

## Implementation Notes

### Difficulty Curve Design

The difficulty scaling uses different mathematical curves for different attributes:
- **Spawn rate**: Linear scaling (predictable increase)
- **Health**: Exponential scaling with exponent 1.3 (gradual ramp-up)
- **Speed**: Remains constant at 1.0x (enemies don't get faster over time)

This creates a balanced difficulty curve where players feel progression through enemy quantity and durability without enemies becoming frustratingly fast.

### Boss Attack Pattern Rotation

Bosses cycle through attack patterns based on level:
- Level 5: Circular spread
- Level 10: Targeted burst
- Level 15: Wave attack
- Level 20+: Cycles repeat

This ensures players encounter variety and must adapt strategies.

### Parallax Layer Design

Three parallax layers create depth:
- **Far layer (0.3x)**: Clouds and distant elements, subtle movement
- **Mid layer (0.6x)**: Terrain features and structures, moderate movement
- **Near layer (0.9x)**: Foreground details, moves almost with camera

This creates a convincing sense of depth without requiring 3D rendering.

### AWS Theme Integration

AWS service themes are applied as visual overlays on top of tier colors:
- Tier determines base color and stats
- Theme adds icon/symbol and slight color tint
- This allows any tier to have any theme (e.g., Elite Lambda, Champion S3)

## Future Enhancements

- **Additional boss attack patterns**: Spiral, homing projectiles, area denial
- **Environmental hazards**: Landscape elements that damage player or enemies
- **Weather effects**: Visual effects like rain or fog that affect visibility
- **Biome system**: Different landscape themes for different map regions
- **Boss phases**: Bosses that change attack patterns at health thresholds
