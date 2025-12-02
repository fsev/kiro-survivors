// Game Configuration
const CONFIG = {
    canvas: { width: 1200, height: 800 },
    player: { speed: 4, size: 40 },
    enemy: { speed: 3, size: 30, spawnRate: 60, maxEnemies: 100 },
    exp: { size: 15, collectRadius: 50 },
    camera: { smoothing: 0.1 },
    levelUp: { expBase: 100, expMultiplier: 1.5 }
};

// Game State
const game = {
    canvas: null,
    ctx: null,
    running: false,
    paused: false,
    score: 0,
    level: 1,
    exp: 0,
    expToNext: 100,
    lives: 3,
    keys: {},
    camera: { x: 0, y: 0 },
    frameCount: 0,
    playerImage: null,
    imageLoaded: false,
    startTime: null,
    gameTime: 0,  // Game time in seconds
    screenShake: { intensity: 0, duration: 0, currentFrame: 0 },
    invulnerable: false,
    invulnerabilityFrames: 0,
    playerFlash: 0
};

// Player
const player = {
    x: 0,
    y: 0,
    speed: CONFIG.player.speed,
    size: CONFIG.player.size,
    weapons: [],
    stats: {
        attackSpeed: 1,
        projectileCount: 1,
        moveSpeed: 1,
        attackRange: 1
    }
};

// Game Arrays
const enemies = [];
const projectiles = [];
const expOrbs = [];
const particles = [];

// Difficulty Manager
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

// Tier System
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

// AWS Theme Manager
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
        const randomKey = keys[Math.floor(Math.random() * keys.length)];
        return { ...this.themes[randomKey], key: randomKey };
    },
    
    blendColors(tierColor, themeColor, themeWeight = 0.4) {
        // Parse tier color (hex)
        const tierHex = tierColor.replace('#', '');
        const tierR = parseInt(tierHex.substring(0, 2), 16);
        const tierG = parseInt(tierHex.substring(2, 4), 16);
        const tierB = parseInt(tierHex.substring(4, 6), 16);
        
        // Parse theme color (hex)
        const themeHex = themeColor.replace('#', '');
        const themeR = parseInt(themeHex.substring(0, 2), 16);
        const themeG = parseInt(themeHex.substring(2, 4), 16);
        const themeB = parseInt(themeHex.substring(4, 6), 16);
        
        // Blend colors
        const blendedR = Math.floor(tierR * (1 - themeWeight) + themeR * themeWeight);
        const blendedG = Math.floor(tierG * (1 - themeWeight) + themeG * themeWeight);
        const blendedB = Math.floor(tierB * (1 - themeWeight) + themeB * themeWeight);
        
        return `#${blendedR.toString(16).padStart(2, '0')}${blendedG.toString(16).padStart(2, '0')}${blendedB.toString(16).padStart(2, '0')}`;
    }
};

// Attack Pattern Engine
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

// High Score Manager
const HighScoreManager = {
    storageKey: 'kiroSurvivorsHighScores',
    
    saveScore(name, score, level) {
        const scores = this.getScores();
        scores.push({
            name: name || 'Anonymous',
            score: score,
            level: level,
            date: new Date().toISOString()
        });
        
        // Sort by score descending
        scores.sort((a, b) => b.score - a.score);
        
        // Keep only top 10
        const top10 = scores.slice(0, 10);
        
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(top10));
        } catch (e) {
            console.error('Failed to save high scores:', e);
        }
        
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

// Boss Manager
const BossManager = {
    activeBoss: null,
    bossNotification: null,
    notificationDuration: 180, // frames (3 seconds at 60fps)
    
    shouldSpawnBoss(level) {
        return level % 5 === 0 && level >= 5;
    },
    
    spawnBoss(level) {
        const bossTypes = ['circular', 'burst', 'wave'];
        const type = bossTypes[Math.floor((level / 5 - 1) % bossTypes.length)];
        
        // Get random theme for boss
        const theme = AWSThemeManager.getRandomTheme();
        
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
            name: `AWS ${theme.name} Boss`,
            color: '#790ECB',
            glowIntensity: 0,
            waveDirection: 0,
            spawnAnimation: 0  // For smooth spawn transition
        };
        
        // Show boss notification
        this.showBossNotification(this.activeBoss.name);
        
        // Trigger screen shake for boss spawn
        triggerScreenShake(15, 30);
        
        // Create dramatic spawn particles
        createBossSpawnParticles(this.activeBoss.x, this.activeBoss.y);
        
        return this.activeBoss;
    },
    
    isBossActive() {
        return this.activeBoss !== null;
    },
    
    defeatBoss() {
        this.activeBoss = null;
    },
    
    showBossNotification(bossName) {
        this.bossNotification = {
            text: `⚠️ ${bossName} has appeared! ⚠️`,
            age: 0,
            duration: this.notificationDuration
        };
    },
    
    updateNotification() {
        if (this.bossNotification) {
            this.bossNotification.age++;
            if (this.bossNotification.age >= this.bossNotification.duration) {
                this.bossNotification = null;
            }
        }
    },
    
    updateBoss() {
        if (!this.activeBoss) return;
        
        const boss = this.activeBoss;
        
        // Update spawn animation
        if (boss.spawnAnimation < 60) {
            boss.spawnAnimation++;
        }
        
        // Move toward player (only after spawn animation)
        if (boss.spawnAnimation >= 30) {
            const dx = player.x - boss.x;
            const dy = player.y - boss.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist > 0) {
                boss.x += (dx / dist) * boss.speed;
                boss.y += (dy / dist) * boss.speed;
            }
        }
        
        // Update glow effect
        boss.glowIntensity = (Math.sin(game.frameCount * 0.05) + 1) / 2;
        
        // Execute attack patterns on cooldown (only after spawn animation)
        if (boss.spawnAnimation >= 60 && game.frameCount - boss.lastAttack >= boss.attackCooldown) {
            this.executeAttack(boss);
            boss.lastAttack = game.frameCount;
        }
        
        // Check collision with player
        if (checkCollision(boss, player)) {
            hitPlayer();
        }
        
        // Check if boss is defeated
        if (boss.health <= 0) {
            this.defeatBoss();
            // Award bonus score for defeating boss
            game.score += 500;
            updateUI();
            createBossDeathParticles(boss.x, boss.y);
            // Trigger screen shake for boss defeat
            triggerScreenShake(20, 40);
        }
    },
    
    executeAttack(boss) {
        let newProjectiles = [];
        
        switch (boss.attackType) {
            case 'circular':
                newProjectiles = AttackPatternEngine.circularSpread(boss);
                break;
            case 'burst':
                newProjectiles = AttackPatternEngine.targetedBurst(boss, player.x, player.y);
                break;
            case 'wave':
                newProjectiles = AttackPatternEngine.waveAttack(boss, boss.waveDirection);
                boss.waveDirection += 0.5; // Rotate wave direction for next attack
                break;
        }
        
        // Add boss projectiles to the projectiles array
        projectiles.push(...newProjectiles);
        
        // Trigger screen shake for boss attack
        triggerScreenShake(8, 15);
        
        // Create attack particles at boss position
        createAttackParticles(boss.x, boss.y, boss.attackType);
    },
    
    checkProjectileCollision(proj) {
        if (!this.activeBoss) return false;
        
        if (checkCollision(proj, this.activeBoss)) {
            this.activeBoss.health -= proj.damage;
            createHitParticles(this.activeBoss.x, this.activeBoss.y);
            return true;
        }
        
        return false;
    }
};

// Initialize Game
function init() {
    game.canvas = document.getElementById('gameCanvas');
    game.ctx = game.canvas.getContext('2d');
    
    // Load player image
    game.playerImage = new Image();
    game.playerImage.onload = () => {
        game.imageLoaded = true;
    };
    game.playerImage.onerror = () => {
        console.log('Image failed to load, using fallback');
        game.imageLoaded = false;
    };
    game.playerImage.src = 'kiro-logo.png';
    
    // Setup controls
    setupControls();
    
    // Give player starting weapon
    player.weapons.push(createWeapon('whip'));
    
    // Initialize game time
    game.startTime = Date.now();
    game.gameTime = 0;
    
    // Update UI
    updateUI();
    
    // Start game loop
    game.running = true;
    gameLoop();
}

// Setup Controls
function setupControls() {
    document.addEventListener('keydown', (e) => {
        game.keys[e.key.toLowerCase()] = true;
        
        // Allow Enter key to submit name
        if (e.key === 'Enter' && document.getElementById('nameEntryModal').classList.contains('active')) {
            submitHighScore();
        }
    });
    
    document.addEventListener('keyup', (e) => {
        game.keys[e.key.toLowerCase()] = false;
    });
    
    document.getElementById('restartBtn').addEventListener('click', restartGame);
    document.getElementById('submitNameBtn').addEventListener('click', submitHighScore);
}

// Create Weapon
function createWeapon(type) {
    const weapons = {
        whip: {
            type: 'whip',
            cooldown: 60,
            lastFired: 0,
            damage: 10,
            fire: function(projIndex) {
                // Calculate angle for circular distribution
                // 360 degrees / number of projectiles = angle between each
                const angleStep = (Math.PI * 2) / player.stats.projectileCount;
                const angle = angleStep * projIndex;
                
                // Color variations for each projectile
                const colors = ['#790ECB', '#9d3ee8', '#b565f0', '#cd8df8', '#e5b5ff'];
                const color = colors[projIndex % colors.length];
                
                // Calculate velocity based on angle
                const speed = 8;
                const vx = Math.cos(angle) * speed;
                const vy = Math.sin(angle) * speed;
                
                // Fire whip in the calculated direction
                projectiles.push({
                    x: player.x,
                    y: player.y,
                    vx: vx,
                    vy: vy,
                    size: 60,
                    damage: this.damage,
                    lifetime: 30,
                    age: 0,
                    type: 'whip',
                    color: color,
                    angle: angle
                });
            }
        },
        boomerang: {
            type: 'boomerang',
            cooldown: 90,
            lastFired: 0,
            damage: 15,
            fire: function(projIndex) {
                // Spread boomerangs in different directions
                const baseAngle = (projIndex / player.stats.projectileCount) * Math.PI * 2;
                
                // Color variations for each projectile
                const colors = ['#790ECB', '#9d3ee8', '#b565f0', '#cd8df8', '#e5b5ff'];
                const color = colors[projIndex % colors.length];
                
                projectiles.push({
                    x: player.x,
                    y: player.y,
                    angle: baseAngle,
                    speed: 4,
                    distance: 0,
                    maxDistance: 200,
                    size: 20,
                    damage: this.damage,
                    lifetime: 120,
                    age: 0,
                    type: 'boomerang',
                    returning: false,
                    color: color
                });
            }
        }
    };
    
    return weapons[type];
}

// Game Loop
function gameLoop() {
    if (!game.running) return;
    
    update();
    render();
    
    game.frameCount++;
    requestAnimationFrame(gameLoop);
}

// Update
function update() {
    if (game.paused) return;
    
    // Update game time
    game.gameTime = (Date.now() - game.startTime) / 1000;
    
    // Update player
    updatePlayer();
    
    // Update camera
    updateCamera();
    
    // Fire weapons
    updateWeapons();
    
    // Update projectiles
    updateProjectiles();
    
    // Spawn enemies
    spawnEnemies();
    
    // Update enemies
    updateEnemies();
    
    // Update boss
    BossManager.updateBoss();
    
    // Update boss notification
    BossManager.updateNotification();
    
    // Update exp orbs
    updateExpOrbs();
    
    // Update particles
    updateParticles();
}

// Update Player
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

// Update Camera
function updateCamera() {
    const targetX = player.x - CONFIG.canvas.width / 2;
    const targetY = player.y - CONFIG.canvas.height / 2;
    
    game.camera.x += (targetX - game.camera.x) * CONFIG.camera.smoothing;
    game.camera.y += (targetY - game.camera.y) * CONFIG.camera.smoothing;
    
    // Apply screen shake
    if (game.screenShake.currentFrame < game.screenShake.duration) {
        const progress = game.screenShake.currentFrame / game.screenShake.duration;
        const intensity = game.screenShake.intensity * (1 - progress);
        
        game.camera.x += (Math.random() - 0.5) * intensity;
        game.camera.y += (Math.random() - 0.5) * intensity;
        
        game.screenShake.currentFrame++;
    }
}

// Trigger Screen Shake
function triggerScreenShake(intensity, duration) {
    game.screenShake.intensity = intensity;
    game.screenShake.duration = duration;
    game.screenShake.currentFrame = 0;
}

// Update Weapons
function updateWeapons() {
    player.weapons.forEach(weapon => {
        const cooldown = weapon.cooldown / player.stats.attackSpeed;
        if (game.frameCount - weapon.lastFired >= cooldown) {
            for (let i = 0; i < player.stats.projectileCount; i++) {
                weapon.fire(i);
            }
            weapon.lastFired = game.frameCount;
        }
    });
}

// Update Projectiles
function updateProjectiles() {
    const cullDistance = 1500; // Distance from camera to cull projectiles
    
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const proj = projectiles[i];
        proj.age++;
        
        // Skip projectiles that haven't spawned yet (negative age for delayed spawns)
        if (proj.age < 0) {
            continue;
        }
        
        // Cull projectiles that are too far from camera (performance optimization)
        const dx = proj.x - (game.camera.x + CONFIG.canvas.width / 2);
        const dy = proj.y - (game.camera.y + CONFIG.canvas.height / 2);
        const distFromCamera = Math.sqrt(dx * dx + dy * dy);
        if (distFromCamera > cullDistance) {
            projectiles.splice(i, 1);
            continue;
        }
        
        if (proj.type === 'whip') {
            proj.x += proj.vx;
            proj.y += proj.vy;
        } else if (proj.type === 'boomerang') {
            if (!proj.returning) {
                proj.distance += proj.speed;
                if (proj.distance >= proj.maxDistance * player.stats.attackRange) {
                    proj.returning = true;
                }
            }
            
            if (proj.returning) {
                const dx = player.x - proj.x;
                const dy = player.y - proj.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist > 5) {
                    proj.x += (dx / dist) * proj.speed;
                    proj.y += (dy / dist) * proj.speed;
                }
            } else {
                proj.angle += 0.1;
                proj.x += Math.cos(proj.angle) * proj.speed;
                proj.y += Math.sin(proj.angle) * proj.speed;
            }
        } else if (proj.type === 'boss') {
            // Boss projectiles move in straight lines
            proj.x += proj.vx;
            proj.y += proj.vy;
            
            // Check collision with player
            if (checkCollision(proj, player)) {
                hitPlayer();
                projectiles.splice(i, 1);
                continue;
            }
        }
        
        // Player projectiles check collision with boss and enemies
        if (proj.type !== 'boss') {
            // Check collision with boss
            if (BossManager.checkProjectileCollision(proj)) {
                // Boss was hit, continue to allow projectile to hit other enemies too
            }
            
            // Check collision with enemies
            enemies.forEach((enemy, enemyIndex) => {
                if (checkCollision(proj, enemy)) {
                    enemy.health -= proj.damage;
                    createHitParticles(enemy.x, enemy.y);
                    
                    if (enemy.health <= 0) {
                        killEnemy(enemyIndex);
                    }
                }
            });
        }
        
        // Remove old projectiles
        if (proj.age >= proj.lifetime) {
            projectiles.splice(i, 1);
        }
    }
}

// Spawn Enemies
function spawnEnemies() {
    // Pause regular enemy spawning when boss is active
    if (BossManager.isBossActive()) {
        return;
    }
    
    // Apply difficulty scaling to spawn rate
    const spawnRateMultiplier = DifficultyManager.getSpawnRateMultiplier(game.gameTime);
    const adjustedSpawnRate = Math.max(1, Math.floor(CONFIG.enemy.spawnRate / spawnRateMultiplier));
    
    if (game.frameCount % adjustedSpawnRate === 0 && enemies.length < CONFIG.enemy.maxEnemies) {
        const side = Math.floor(Math.random() * 4);
        let x, y;
        
        const spawnDistance = 600;
        
        switch(side) {
            case 0: // Top
                x = player.x + (Math.random() - 0.5) * CONFIG.canvas.width * 2;
                y = player.y - spawnDistance;
                break;
            case 1: // Right
                x = player.x + spawnDistance;
                y = player.y + (Math.random() - 0.5) * CONFIG.canvas.height * 2;
                break;
            case 2: // Bottom
                x = player.x + (Math.random() - 0.5) * CONFIG.canvas.width * 2;
                y = player.y + spawnDistance;
                break;
            case 3: // Left
                x = player.x - spawnDistance;
                y = player.y + (Math.random() - 0.5) * CONFIG.canvas.height * 2;
                break;
        }
        
        // Get enemy tier based on game time
        const tier = DifficultyManager.getEnemyTier(game.gameTime);
        const tierProps = TierSystem.getTierProperties(tier);
        
        // Assign random AWS theme
        const theme = AWSThemeManager.getRandomTheme();
        
        // Blend tier color with theme color for visual variety
        const blendedColor = AWSThemeManager.blendColors(tierProps.color, theme.color);
        
        // Apply difficulty multipliers
        const healthMultiplier = DifficultyManager.getHealthMultiplier(game.gameTime);
        const speedMultiplier = DifficultyManager.getSpeedMultiplier(game.gameTime);
        
        // Calculate enemy stats with tier and difficulty multipliers
        const baseHealth = 30;
        const health = baseHealth * tierProps.healthMultiplier * healthMultiplier;
        const size = CONFIG.enemy.size * tierProps.sizeMultiplier;
        const speed = CONFIG.enemy.speed * tierProps.speedMultiplier * speedMultiplier;
        
        enemies.push({
            x: x,
            y: y,
            size: size,
            speed: speed,
            health: health,
            maxHealth: health,
            tier: tier,
            theme: theme,
            tierColor: tierProps.color,
            color: blendedColor,
            scoreValue: tierProps.scoreValue
        });
    }
}

// Update Enemies
function updateEnemies() {
    enemies.forEach((enemy, index) => {
        // Move toward player
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist > 0) {
            enemy.x += (dx / dist) * enemy.speed;
            enemy.y += (dy / dist) * enemy.speed;
        }
        
        // Check collision with player
        if (checkCollision(enemy, player)) {
            hitPlayer();
            enemies.splice(index, 1);
        }
    });
}

// Kill Enemy
function killEnemy(index) {
    const enemy = enemies[index];
    
    // Drop exp orb
    expOrbs.push({
        x: enemy.x,
        y: enemy.y,
        size: CONFIG.exp.size,
        value: 10
    });
    
    // Add score based on enemy tier
    const scoreValue = enemy.scoreValue || 10;
    game.score += scoreValue;
    updateUI();
    
    // Create death particles with enemy color
    createDeathParticles(enemy.x, enemy.y, enemy.color);
    
    enemies.splice(index, 1);
}

// Update Exp Orbs
function updateExpOrbs() {
    for (let i = expOrbs.length - 1; i >= 0; i--) {
        const orb = expOrbs[i];
        
        // Move toward player if close
        const dx = player.x - orb.x;
        const dy = player.y - orb.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < CONFIG.exp.collectRadius) {
            orb.x += (dx / dist) * 3;
            orb.y += (dy / dist) * 3;
        }
        
        // Check collection
        if (dist < player.size / 2 + orb.size) {
            collectExp(orb.value);
            expOrbs.splice(i, 1);
        }
    }
}

// Collect Exp
function collectExp(amount) {
    game.exp += amount;
    
    if (game.exp >= game.expToNext) {
        levelUp();
    }
    
    updateUI();
}

// Level Up
function levelUp() {
    game.level++;
    game.exp -= game.expToNext;
    
    // Reduced thresholds for early levels to reach first boss faster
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
    
    // Check if boss should spawn
    if (BossManager.shouldSpawnBoss(game.level)) {
        BossManager.spawnBoss(game.level);
    }
    
    // Show level up modal
    showLevelUpModal();
    
    updateUI();
}

// Show Level Up Modal
function showLevelUpModal() {
    game.paused = true;
    
    const modal = document.getElementById('levelUpModal');
    const options = document.getElementById('powerupOptions');
    options.innerHTML = '';
    
    const powerups = [
        { name: 'Attack Speed', desc: '+20% faster attacks', stat: 'attackSpeed', value: 0.2 },
        { name: 'Extra Projectile', desc: '+1 projectile per attack', stat: 'projectileCount', value: 1 },
        { name: 'Movement Speed', desc: '+15% faster movement', stat: 'moveSpeed', value: 0.15 },
        { name: 'Attack Range', desc: '+25% larger attack range', stat: 'attackRange', value: 0.25 }
    ];
    
    // Show all powerups
    powerups.forEach(powerup => {
        const div = document.createElement('div');
        div.className = 'powerup-option';
        div.innerHTML = `
            <div class="powerup-title">${powerup.name}</div>
            <div class="powerup-desc">${powerup.desc}</div>
        `;
        div.onclick = () => selectPowerup(powerup);
        options.appendChild(div);
    });
    
    modal.classList.add('active');
}

// Select Powerup
function selectPowerup(powerup) {
    if (powerup.stat === 'projectileCount') {
        player.stats[powerup.stat] += powerup.value;
    } else {
        player.stats[powerup.stat] += powerup.value;
    }
    
    document.getElementById('levelUpModal').classList.remove('active');
    game.paused = false;
}

// Hit Player
function hitPlayer() {
    // Check invulnerability
    if (game.invulnerable) return;
    
    game.lives--;
    updateUI();
    
    // Trigger stronger screen shake for hit feedback
    triggerScreenShake(15, 30);
    
    // Create hit particles
    createHitParticles(player.x, player.y);
    
    // Set invulnerability
    game.invulnerable = true;
    game.invulnerabilityFrames = 90; // 1.5 seconds at 60fps
    
    // Trigger player flash effect
    game.playerFlash = 30; // Flash for 0.5 seconds
    
    if (game.lives <= 0) {
        gameOver();
    }
}

// Game Over
function gameOver() {
    game.running = false;
    game.paused = true;
    
    document.getElementById('finalScore').textContent = game.score;
    document.getElementById('finalLevel').textContent = game.level;
    
    // Check if this is a high score
    if (HighScoreManager.isHighScore(game.score)) {
        // Show name entry modal
        document.getElementById('nameEntryModal').classList.add('active');
        document.getElementById('playerNameInput').value = '';
        document.getElementById('playerNameInput').focus();
    } else {
        // Just show game over with high scores
        displayHighScores();
        document.getElementById('gameOver').classList.add('active');
    }
}

// Display High Scores
function displayHighScores(currentScore = null) {
    const scores = HighScoreManager.getScores();
    const container = document.getElementById('highScoresList');
    container.innerHTML = '';
    
    if (scores.length === 0) {
        container.innerHTML = '<p class="no-scores">No high scores yet. Be the first!</p>';
        return;
    }
    
    scores.forEach((entry, index) => {
        const isCurrentScore = currentScore !== null && entry.score === currentScore;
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

// Submit High Score
function submitHighScore() {
    const nameInput = document.getElementById('playerNameInput');
    const playerName = nameInput.value.trim() || 'Anonymous';
    
    // Save the score
    HighScoreManager.saveScore(playerName, game.score, game.level);
    
    // Hide name entry modal
    document.getElementById('nameEntryModal').classList.remove('active');
    
    // Show game over screen with high scores
    displayHighScores(game.score);
    document.getElementById('gameOver').classList.add('active');
}

// Restart Game
function restartGame() {
    // Reset game state
    game.score = 0;
    game.level = 1;
    game.exp = 0;
    game.expToNext = 100;
    game.lives = 3;
    game.frameCount = 0;
    game.camera = { x: 0, y: 0 };
    game.startTime = Date.now();
    game.gameTime = 0;
    game.screenShake = { intensity: 0, duration: 0, currentFrame: 0 };
    game.invulnerable = false;
    game.invulnerabilityFrames = 0;
    game.playerFlash = 0;
    
    // Reset player
    player.x = 0;
    player.y = 0;
    player.weapons = [createWeapon('whip')];
    player.stats = {
        attackSpeed: 1,
        projectileCount: 1,
        moveSpeed: 1,
        attackRange: 1
    };
    
    // Clear arrays
    enemies.length = 0;
    projectiles.length = 0;
    expOrbs.length = 0;
    particles.length = 0;
    
    // Reset boss state
    BossManager.activeBoss = null;
    BossManager.bossNotification = null;
    
    // Hide modals
    document.getElementById('gameOver').classList.remove('active');
    document.getElementById('nameEntryModal').classList.remove('active');
    
    // Update UI
    updateUI();
    
    // Restart game
    game.running = true;
    game.paused = false;
    gameLoop();
}

// Update UI
function updateUI() {
    document.getElementById('score').textContent = game.score;
    document.getElementById('level').textContent = game.level;
    
    const expPercent = (game.exp / game.expToNext) * 100;
    document.getElementById('expFill').style.width = expPercent + '%';
    document.getElementById('expText').textContent = `${game.exp} / ${game.expToNext}`;
    
    const livesContainer = document.getElementById('lives');
    livesContainer.innerHTML = '';
    for (let i = 0; i < game.lives; i++) {
        const heart = document.createElement('div');
        heart.className = 'heart';
        livesContainer.appendChild(heart);
    }
}

// Particles
function createHitParticles(x, y) {
    for (let i = 0; i < 5; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 4,
            vy: (Math.random() - 0.5) * 4,
            size: Math.random() * 4 + 2,
            color: '#790ECB',
            lifetime: 30,
            age: 0
        });
    }
}

function createDeathParticles(x, y, color = '#ff4444') {
    for (let i = 0; i < 10; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.5) * 6,
            size: Math.random() * 6 + 3,
            color: color,
            lifetime: 40,
            age: 0
        });
    }
}

function createBossSpawnParticles(x, y) {
    // Create dramatic purple particles for boss spawn
    for (let i = 0; i < 30; i++) {
        const angle = (Math.PI * 2 / 30) * i;
        const speed = 4 + Math.random() * 4;
        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: Math.random() * 8 + 4,
            color: i % 2 === 0 ? '#790ECB' : '#9d3ee8',
            lifetime: 60,
            age: 0
        });
    }
}

function createBossDeathParticles(x, y) {
    // Create massive explosion of particles for boss defeat
    for (let i = 0; i < 50; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 8;
        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: Math.random() * 10 + 5,
            color: ['#790ECB', '#9d3ee8', '#b565f0', '#cd8df8', '#e5b5ff'][Math.floor(Math.random() * 5)],
            lifetime: 80,
            age: 0
        });
    }
}

function createAttackParticles(x, y, attackType) {
    // Create particles based on attack type
    const particleCount = attackType === 'circular' ? 20 : 10;
    const colors = ['#ff0066', '#ff3366', '#ff6633'];
    
    for (let i = 0; i < particleCount; i++) {
        const angle = attackType === 'circular' ? (Math.PI * 2 / particleCount) * i : Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 3;
        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: Math.random() * 5 + 2,
            color: colors[Math.floor(Math.random() * colors.length)],
            lifetime: 30,
            age: 0
        });
    }
}

function updateParticles() {
    const cullDistance = 1500; // Distance from camera to cull particles
    
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.age++;
        
        // Cull particles that are too far from camera (performance optimization)
        const dx = p.x - (game.camera.x + CONFIG.canvas.width / 2);
        const dy = p.y - (game.camera.y + CONFIG.canvas.height / 2);
        const distFromCamera = Math.sqrt(dx * dx + dy * dy);
        if (distFromCamera > cullDistance) {
            particles.splice(i, 1);
            continue;
        }
        
        if (p.age >= p.lifetime) {
            particles.splice(i, 1);
        }
    }
}

// Collision Detection
function checkCollision(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return distance < (a.size / 2 + b.size / 2);
}

// Helper function to darken a color
function darkenColor(color, factor) {
    // Parse hex color
    const hex = color.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    
    // Darken
    const newR = Math.floor(r * (1 - factor));
    const newG = Math.floor(g * (1 - factor));
    const newB = Math.floor(b * (1 - factor));
    
    // Convert back to hex
    return `#${newR.toString(16).padStart(2, '0')}${newG.toString(16).padStart(2, '0')}${newB.toString(16).padStart(2, '0')}`;
}

// Render
function render() {
    const ctx = game.ctx;
    
    // Clear canvas
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, CONFIG.canvas.width, CONFIG.canvas.height);
    
    // Save context
    ctx.save();
    
    // Apply camera transform
    ctx.translate(-game.camera.x, -game.camera.y);
    
    // Draw grid
    drawGrid();
    
    // Draw exp orbs
    expOrbs.forEach(orb => {
        ctx.fillStyle = '#FFD700';
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#FFA500';
        ctx.lineWidth = 2;
        ctx.stroke();
    });
    
    // Draw enemies
    enemies.forEach(enemy => {
        // Use blended color (tier + theme)
        ctx.fillStyle = enemy.color || '#ff4444';
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.size / 2, 0, Math.PI * 2);
        ctx.fill();
        
        // Darker stroke based on blended color
        const strokeColor = enemy.color ? darkenColor(enemy.color, 0.3) : '#cc0000';
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // Draw AWS theme icon/symbol
        if (enemy.theme) {
            ctx.fillStyle = '#ffffff';
            ctx.font = `bold ${Math.floor(enemy.size * 0.4)}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            
            // Add shadow for better visibility
            ctx.shadowBlur = 4;
            ctx.shadowColor = '#000000';
            ctx.fillText(enemy.theme.icon, enemy.x, enemy.y);
            ctx.shadowBlur = 0;
        }
        
        // Health bar
        const barWidth = enemy.size;
        const barHeight = 4;
        const healthPercent = enemy.health / enemy.maxHealth;
        
        ctx.fillStyle = '#333';
        ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.size / 2 - 10, barWidth, barHeight);
        
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.size / 2 - 10, barWidth * healthPercent, barHeight);
    });
    
    // Draw boss
    if (BossManager.activeBoss) {
        const boss = BossManager.activeBoss;
        
        // Calculate spawn animation scale (smooth transition from 0 to 1)
        const spawnProgress = Math.min(boss.spawnAnimation / 60, 1);
        const spawnScale = spawnProgress < 0.5 ? 
            2 * spawnProgress * spawnProgress : // Ease in
            1 - Math.pow(-2 * spawnProgress + 2, 2) / 2; // Ease out
        
        // Apply spawn animation opacity
        const spawnOpacity = Math.min(boss.spawnAnimation / 30, 1);
        
        ctx.save();
        ctx.globalAlpha = spawnOpacity;
        
        // Draw outer pulsing glow/aura effect (larger, more dramatic)
        const outerGlowRadius = (boss.size / 2 + 20 + (boss.glowIntensity * 15)) * spawnScale;
        const outerGradient = ctx.createRadialGradient(boss.x, boss.y, boss.size / 2 * spawnScale, boss.x, boss.y, outerGlowRadius);
        outerGradient.addColorStop(0, 'rgba(121, 14, 203, 0.6)');
        outerGradient.addColorStop(0.5, 'rgba(121, 14, 203, 0.3)');
        outerGradient.addColorStop(1, 'rgba(121, 14, 203, 0)');
        
        ctx.fillStyle = outerGradient;
        ctx.beginPath();
        ctx.arc(boss.x, boss.y, outerGlowRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw inner glow layer for more depth
        const innerGlowRadius = (boss.size / 2 + 5 + (boss.glowIntensity * 8)) * spawnScale;
        const innerGradient = ctx.createRadialGradient(boss.x, boss.y, (boss.size / 2 - 10) * spawnScale, boss.x, boss.y, innerGlowRadius);
        innerGradient.addColorStop(0, 'rgba(157, 62, 232, 0.8)');
        innerGradient.addColorStop(1, 'rgba(121, 14, 203, 0.2)');
        
        ctx.fillStyle = innerGradient;
        ctx.beginPath();
        ctx.arc(boss.x, boss.y, innerGlowRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw boss body with unique color scheme
        ctx.fillStyle = boss.color;
        ctx.beginPath();
        ctx.arc(boss.x, boss.y, (boss.size / 2) * spawnScale, 0, Math.PI * 2);
        ctx.fill();
        
        // Boss stroke with pulsing effect
        const strokeWidth = (4 + (boss.glowIntensity * 2)) * spawnScale;
        ctx.strokeStyle = '#9d3ee8';
        ctx.lineWidth = strokeWidth;
        ctx.shadowBlur = 10 * spawnScale;
        ctx.shadowColor = '#9d3ee8';
        ctx.stroke();
        ctx.shadowBlur = 0;
        
        // Add secondary stroke for more visual distinction
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2 * spawnScale;
        ctx.stroke();
        
        // Draw boss name/title with enhanced styling (only after spawn animation)
        if (spawnProgress > 0.5) {
            const textAlpha = (spawnProgress - 0.5) * 2;
            ctx.globalAlpha = textAlpha;
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 18px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.shadowBlur = 6;
            ctx.shadowColor = '#000000';
            ctx.fillText(boss.name, boss.x, boss.y - (boss.size / 2) * spawnScale - 35);
            ctx.shadowBlur = 0;
            ctx.globalAlpha = spawnOpacity;
        }
        
        // Draw boss health bar (larger and more prominent)
        const bossBarWidth = boss.size * 1.8 * spawnScale;
        const bossBarHeight = 10 * spawnScale;
        const bossHealthPercent = boss.health / boss.maxHealth;
        
        // Health bar background with border
        ctx.fillStyle = '#222';
        ctx.fillRect(boss.x - bossBarWidth / 2, boss.y - (boss.size / 2) * spawnScale - 22, bossBarWidth, bossBarHeight);
        
        // Health fill with gradient for visual appeal
        const healthGradient = ctx.createLinearGradient(
            boss.x - bossBarWidth / 2, 
            boss.y - (boss.size / 2) * spawnScale - 22,
            boss.x - bossBarWidth / 2 + bossBarWidth * bossHealthPercent,
            boss.y - (boss.size / 2) * spawnScale - 22
        );
        
        // Color changes based on health percentage
        if (bossHealthPercent > 0.6) {
            healthGradient.addColorStop(0, '#ff0066');
            healthGradient.addColorStop(1, '#ff3388');
        } else if (bossHealthPercent > 0.3) {
            healthGradient.addColorStop(0, '#ff6600');
            healthGradient.addColorStop(1, '#ff8833');
        } else {
            healthGradient.addColorStop(0, '#ff0000');
            healthGradient.addColorStop(1, '#ff3333');
        }
        
        ctx.fillStyle = healthGradient;
        ctx.fillRect(boss.x - bossBarWidth / 2, boss.y - (boss.size / 2) * spawnScale - 22, bossBarWidth * bossHealthPercent, bossBarHeight);
        
        // Health bar border with glow
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2 * spawnScale;
        ctx.shadowBlur = 4 * spawnScale;
        ctx.shadowColor = '#ffffff';
        ctx.strokeRect(boss.x - bossBarWidth / 2, boss.y - (boss.size / 2) * spawnScale - 22, bossBarWidth, bossBarHeight);
        ctx.shadowBlur = 0;
        
        // Display health text on the bar (only after spawn animation)
        if (spawnProgress > 0.5) {
            const textAlpha = (spawnProgress - 0.5) * 2;
            ctx.globalAlpha = textAlpha;
            ctx.fillStyle = '#ffffff';
            ctx.font = `bold ${10 * spawnScale}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowBlur = 3;
            ctx.shadowColor = '#000000';
            ctx.fillText(`${Math.ceil(boss.health)} / ${boss.maxHealth}`, boss.x, boss.y - (boss.size / 2) * spawnScale - 17);
            ctx.shadowBlur = 0;
        }
        
        ctx.restore();
    }
    
    // Draw projectiles
    projectiles.forEach(proj => {
        // Skip projectiles that haven't spawned yet
        if (proj.age < 0) return;
        
        if (proj.type === 'whip') {
            ctx.save();
            ctx.translate(proj.x, proj.y);
            ctx.rotate(proj.angle);
            
            ctx.fillStyle = proj.color || '#790ECB';
            ctx.fillRect(-proj.size / 2, -5, proj.size, 10);
            
            // Add glow effect
            ctx.shadowBlur = 10;
            ctx.shadowColor = proj.color || '#790ECB';
            ctx.fillRect(-proj.size / 2, -5, proj.size, 10);
            ctx.shadowBlur = 0;
            
            ctx.restore();
        } else if (proj.type === 'boomerang') {
            ctx.fillStyle = proj.color || '#9d3ee8';
            ctx.beginPath();
            ctx.arc(proj.x, proj.y, proj.size / 2, 0, Math.PI * 2);
            ctx.fill();
            
            // Add glow effect
            ctx.shadowBlur = 10;
            ctx.shadowColor = proj.color || '#9d3ee8';
            ctx.fill();
            ctx.shadowBlur = 0;
        } else if (proj.type === 'boss') {
            // Draw boss projectiles
            ctx.fillStyle = proj.color || '#ff0066';
            ctx.beginPath();
            ctx.arc(proj.x, proj.y, proj.size / 2, 0, Math.PI * 2);
            ctx.fill();
            
            // Add glow effect
            ctx.shadowBlur = 8;
            ctx.shadowColor = proj.color || '#ff0066';
            ctx.fill();
            ctx.shadowBlur = 0;
            
            // Add a darker border
            ctx.strokeStyle = '#cc0044';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    });
    
    // Draw player (with flash effect for hit feedback)
    // Skip rendering every other frame during flash for blink effect
    if (!(game.playerFlash > 0 && Math.floor(game.playerFlash / 5) % 2 === 0)) {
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
    }
    
    // Draw invulnerability indicator
    if (game.invulnerable) {
        ctx.strokeStyle = 'rgba(121, 14, 203, 0.6)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.size / 2 + 8, 0, Math.PI * 2);
        ctx.stroke();
        
        // Add pulsing outer ring
        const pulseSize = player.size / 2 + 8 + (Math.sin(game.frameCount * 0.2) * 3);
        ctx.strokeStyle = 'rgba(157, 62, 232, 0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(player.x, player.y, pulseSize, 0, Math.PI * 2);
        ctx.stroke();
    }
    
    // Draw particles (batched by color for performance)
    const particlesByColor = {};
    particles.forEach(p => {
        if (!particlesByColor[p.color]) {
            particlesByColor[p.color] = [];
        }
        particlesByColor[p.color].push(p);
    });
    
    Object.keys(particlesByColor).forEach(color => {
        ctx.fillStyle = color;
        particlesByColor[color].forEach(p => {
            const alpha = 1 - (p.age / p.lifetime);
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        });
    });
    
    ctx.globalAlpha = 1;
    
    // Restore context
    ctx.restore();
    
    // Draw boss notification (in screen space, not world space)
    if (BossManager.bossNotification) {
        const notification = BossManager.bossNotification;
        const alpha = notification.age < 30 ? notification.age / 30 : 
                     notification.age > notification.duration - 30 ? (notification.duration - notification.age) / 30 : 1;
        
        ctx.globalAlpha = alpha;
        
        // Background
        ctx.fillStyle = 'rgba(121, 14, 203, 0.9)';
        ctx.fillRect(CONFIG.canvas.width / 2 - 300, 100, 600, 80);
        
        // Border
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.strokeRect(CONFIG.canvas.width / 2 - 300, 100, 600, 80);
        
        // Text
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowBlur = 4;
        ctx.shadowColor = '#000000';
        ctx.fillText(notification.text, CONFIG.canvas.width / 2, 140);
        ctx.shadowBlur = 0;
        
        ctx.globalAlpha = 1;
    }
}

// Draw Grid
function drawGrid() {
    const ctx = game.ctx;
    const gridSize = 100;
    const startX = Math.floor(game.camera.x / gridSize) * gridSize;
    const startY = Math.floor(game.camera.y / gridSize) * gridSize;
    const endX = startX + CONFIG.canvas.width + gridSize;
    const endY = startY + CONFIG.canvas.height + gridSize;
    
    ctx.strokeStyle = 'rgba(121, 14, 203, 0.1)';
    ctx.lineWidth = 1;
    
    for (let x = startX; x < endX; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, startY);
        ctx.lineTo(x, endY);
        ctx.stroke();
    }
    
    for (let y = startY; y < endY; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
        ctx.stroke();
    }
}

// Start game when page loads
window.addEventListener('load', init);
