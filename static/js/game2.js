// game.js actualizado para usar una imagen estática en lugar de spritesheet animado

let config = {
    type: Phaser.AUTO,
    width: window.innerWidth,
    height: window.innerHeight,
    parent: 'game-container',
    physics: {
        default: 'arcade',
        arcade: { debug: false }
    },
    input: {
        gamepad: true
    },
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: window.innerWidth,
        height: window.innerHeight
    },
    scene: {
        preload: preload,
        create: create,
        update: update
    }
};

let game = new Phaser.Game(config);

let player, cursors, keyA, keyD, keySpace;
let bullets, enemies;
let restartButton, gameOverText, currentBackground;
let startImage, startText;

let score = 0;
let lives = 3;
let currentLevel = 1;
let boss;
let enemySpeed = 50;
let enemyDirection = 1;
let isGameOver = false;
let isGameStarted = false;
let lastFired = 0;
let fireDelay = 300;
let backgroundMusic;
let gameOverImage;

let scoreText, livesText, levelText;
let gamepad;
let gamepadConnected = false;

const bossWarnings = {
    4: "¡Declaraciones atrasadas!",
    8: "¡El balance no cuadra!",
    12: "¡El IVA no fue declarado!",
    16: "¡Retenciones mal aplicadas!"
    // Puedes seguir agregando: 20, 24, etc.
};

function preload() {
    this.load.image('start-bg', '/static/images/start-bg.png');
    this.load.image('background1', '/static/images/background1.png');
    this.load.image('background2', '/static/images/background2.png');
    this.load.image('background3', '/static/images/background3.png');
    this.load.image('background4', '/static/images/background4.png');
    this.load.image('background5', '/static/images/background5.png');
    this.load.image('player', '/static/images/player.png'); 
    this.load.image('bullet', '/static/images/bullet.png');
    this.load.image('enemy', '/static/images/enemy.png');
    this.load.image('boss', '/static/images/boss.png');
    this.load.image('gameover-banner', '/static/images/gameover.png');
    this.load.audio('shoot', '/static/sounds/shoot.wav');
    this.load.audio('explosion', '/static/sounds/explosion.wav');
    this.load.audio('backgroundMusic', '/static/sounds/music.mp3');
}

function create() {
    let fullScreenActivated = false;

    this.input.keyboard.on('keydown-F', () => {
        if (!this.scale.isFullscreen && !fullScreenActivated) {
            this.scale.startFullscreen();
            fullScreenActivated = true;
        } else if (this.scale.isFullscreen && fullScreenActivated) {
           //location.reload();
        }
    });
    startImage = this.add.image(0, 0, 'start-bg').setOrigin(0, 0).setDisplaySize(config.width, config.height).setDepth(-1);
    startText = this.add.text(config.width / 2, config.height - 150, 'Presiona ENTER', {
        fontFamily: 'MetalSlugLatino', fontSize: '80px', fill: '#ffffff'
    }).setOrigin(0.5);
    this.tweens.add({ targets: startText, alpha: 0, ease: 'Linear', duration: 500, yoyo: true, repeat: -1 });

    if (!backgroundMusic) {
        backgroundMusic = this.sound.add('backgroundMusic', { loop: true, volume: 3.0 });
        backgroundMusic.play();
    }

    this.input.keyboard.once('keydown-ENTER', () => startGame.call(this));
    this.input.gamepad.once('connected', pad => { gamepad = pad; gamepadConnected = true; });
    this.input.keyboard.on('keydown-F', () => {
    if (!this.scale.isFullscreen) {
        this.scale.startFullscreen();
    } else {
        this.scale.stopFullscreen();
    }
    });
    
}

function startGame() {
    isGameStarted = true;
    startImage.destroy();
    startText.destroy();

    currentBackground = this.add.image(0, 0, 'background1').setOrigin(0, 0).setDisplaySize(config.width, config.height).setDepth(-1);

    player = this.physics.add.image(config.width / 2, config.height - 100, 'player').setScale(0.3);
    player.setCollideWorldBounds(true);

    cursors = this.input.keyboard.createCursorKeys();
    keyA = this.input.keyboard.addKey('A');
    keyD = this.input.keyboard.addKey('D');
    keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    bullets = this.physics.add.group({ defaultKey: 'bullet', maxSize: 20 });
    enemies = this.physics.add.group();

    this.shootSound = this.sound.add('shoot');
    this.explosionSound = this.sound.add('explosion');

    scoreText = this.add.text(20, 20, 'Score: 0', { fontFamily: 'MetalSlugLatino', fontSize: '24px', fill: '#fff' });
    livesText = this.add.text(20, 50, 'Vidas: 3', { fontFamily: 'MetalSlugLatino', fontSize: '24px', fill: '#fff' });
    levelText = this.add.text(20, 80, 'Nivel: 1', { fontFamily: 'MetalSlugLatino', fontSize: '24px', fill: '#fff' });

    gameOverText = this.add.text(config.width / 2, config.height / 2, 'GAME OVER\nPresiona R o START', {
        fontFamily: 'MetalSlugLatino', fontSize: '78px', fill: '#ffffff', align: 'center'
    }).setOrigin(0.5).setVisible(false);
    gameOverImage = this.add.image(config.width / 2, config.height / 2 - 250, 'gameover-banner')
    .setOrigin(0.5)
    .setVisible(false)
    .setScale(0.2); // Ajusta el tamaño si es necesario

    restartButton = this.add.text(config.width / 2, config.height / 2 + 100, 'Reiniciar', {
        fontFamily: 'MetalSlugLatino', fontSize: '32px', fill: '#ffffff', backgroundColor: '#000000', padding: { x: 20, y: 10 }
    }).setOrigin(0.5).setInteractive().setVisible(false);

    restartButton.on('pointerdown', () => { if (isGameOver) resetGame(this); });
    this.input.keyboard.on('keydown-R', () => { if (isGameOver) resetGame(this); });

    updateBackground(this);
    spawnEnemies(this);
}

function update() {
    if (!isGameStarted && gamepadConnected && gamepad && gamepad.buttons[9].pressed) startGame.call(this);
    if (isGameOver && gamepadConnected && gamepad && gamepad.buttons[9].pressed) resetGame(this);
    if (!isGameStarted || isGameOver) return;

    let move = 0;
    if (cursors && (cursors.left.isDown || keyA.isDown)) move = -1;
    else if (cursors.right.isDown || keyD.isDown) move = 1;

    if (gamepadConnected && gamepad) {
        const axisH = gamepad.axes.length > 0 ? gamepad.axes[0].getValue() : 0;
        if (Math.abs(axisH) > 0.1) move = axisH;
        if (gamepad.buttons[0].pressed && this.time.now > lastFired + fireDelay) {
            shootBullet.call(this);
            lastFired = this.time.now;
        }
    } else if (keySpace.isDown && this.time.now > lastFired + fireDelay) {
        shootBullet.call(this);
        lastFired = this.time.now;
    }

    player.setVelocityX(300 * move);

    bullets.children.iterate(bullet => { if (bullet && bullet.y < 0) bullet.destroy(); });

    if (enemies.getChildren().length > 0 && currentLevel % 4 !== 0) {
        let reachedEdge = false;
        enemies.children.iterate(enemy => {
            if (!enemy || !enemy.active || !enemy.body) return;
            enemy.x += 0.5 * enemySpeed * enemyDirection * (1 / 60);
            if (enemy.x <= 50 || enemy.x >= config.width - 50) reachedEdge = true;
            if (enemy.y > config.height - 100) {
                enemy.destroy();
                lives--;
                if (livesText) livesText.setText('Vidas: ' + lives);
                if (lives <= 0) triggerGameOver.call(this);
            }
        });
        if (reachedEdge) enemyDirection *= -1;
    }

    if (boss && boss.active && boss.y > config.height - 100) {
        boss.destroy();
        lives--;
        if (livesText) livesText.setText('Vidas: ' + lives);
        if (lives <= 0) triggerGameOver.call(this);
    }

    if (!isGameOver && enemies.countActive(true) === 0 && (!boss || !boss.active)) {
        currentLevel++;
        if (levelText) levelText.setText('Nivel: ' + currentLevel);
        updateBackground(this);
        spawnEnemies(this);
    }
}

function shootBullet() {
    const bullet = bullets.get(player.x, player.y - 30);
    if (bullet) {
        bullet.setActive(true).setVisible(true);
        bullet.body.velocity.y = -500;
        this.shootSound.play();
    }
}

function spawnEnemies(scene) {
    if (currentLevel % 4 === 0) {
        const warning = bossWarnings[currentLevel];
        if (warning) {
            showWarningScreen.call(scene, warning, () => {
                spawnBoss(scene);
            });
        } else {
            spawnBoss(scene);
        }
    } else {
        spawnStandardEnemies(scene);
    }
}

function spawnBoss(scene) {
    boss = scene.physics.add.image(config.width / 2, 150, 'boss');
    boss.setVelocityX(200 + currentLevel * 20).setCollideWorldBounds(true).setBounce(1, 0);
    fireDelay = 800;
    scene.physics.add.overlap(bullets, boss, handleBulletBossCollision, null, scene);
    scene.physics.add.overlap(boss, player, handleEnemyPlayerCollision, null, scene);
}

function spawnStandardEnemies(scene) {
    const cols = 2 + Math.floor(currentLevel / 4);
    const rows = 1 + Math.floor(currentLevel / 4);
    const spacingX = 80, spacingY = 70;
    const totalWidth = spacingX * (cols - 1);
    const startX = (config.width / 2) - (totalWidth / 2);
    fireDelay = 300;

    for (let row = 0; row < rows; row++) {
        for (let i = 0; i < cols; i++) {
            const enemy = enemies.create(startX + i * spacingX, 100 + row * spacingY, 'enemy');
            enemy.setVelocityY(35 + currentLevel * 5);
            enemy.setCollideWorldBounds(true);
        }
    }

    enemySpeed = 100 + (currentLevel * 10);
    scene.physics.add.overlap(bullets, enemies, handleBulletEnemyCollision, null, scene);
    scene.physics.add.overlap(enemies, player, handleEnemyPlayerCollision, null, scene);
}

function showWarningScreen(message, callback) {
    const warningText = this.add.text(config.width / 2, config.height / 2, message, {
        fontFamily: 'MetalSlugLatino',
        fontSize: '64px',
        fill: '#ffffff',
        align: 'center'
    }).setOrigin(0.5);

    this.physics.pause();

    this.time.delayedCall(2500, () => {
        warningText.destroy();
        this.physics.resume();
        callback();
    });
}

function handleBulletEnemyCollision(bullet, enemy) {
    bullet.destroy();
    enemy.destroy();
    this.explosionSound.play();
    score += 100;
    if (scoreText) scoreText.setText('Score: ' + score);
}

function handleEnemyPlayerCollision(player, enemy) {
    enemy.destroy();
    lives--;
    if (livesText) livesText.setText('Vidas: ' + lives);
    if (lives <= 0) triggerGameOver.call(this);
}

function handleBulletBossCollision(bullet, bossEntity) {
    bullet.destroy();
    bossEntity.destroy();
    this.explosionSound.play();
    score += 500;
    if (scoreText) scoreText.setText('Score: ' + score);
    currentLevel++;
    if (levelText) levelText.setText('Nivel: ' + currentLevel);
    updateBackground(this);
    spawnEnemies(this);
}

function triggerGameOver() {
    isGameOver = true;
    player.disableBody(true, true);
    enemies.clear(true, true);
    if (boss) boss.destroy();
    if (backgroundMusic && backgroundMusic.isPlaying) backgroundMusic.stop();

    if (gameOverText) gameOverText.setVisible(true);
    if (restartButton) restartButton.setVisible(true);
    if (gameOverImage) gameOverImage.setVisible(true);

    // High scores con nombre
    let highScores = JSON.parse(localStorage.getItem('highScores')) || [];

    // Validar que score esté definido correctamente
    if (typeof score === 'number' && score > 0) {
        highScores.push({ name: 'AAA', score: score });
        highScores.sort((a, b) => b.score - a.score);
        highScores = highScores.slice(0, 3);

        // Reemplazar 'AAA' por el nombre del jugador
        const index = highScores.findIndex(s => s.name === 'AAA' && s.score === score);
        if (index !== -1) {
            const name = prompt("¡Nuevo high score! Ingresa tu nombre:");
            highScores[index].name = name ? name.toUpperCase().substring(0, 10) : 'ANÓNIMO';
        }

        localStorage.setItem('highScores', JSON.stringify(highScores));
    }

    // Mostrar high scores en pantalla
    let highScoreText = '🏆 High Scores:\n' + highScores.map((s, i) => {
        const name = s?.name ?? '???';
        const scoreVal = s?.score ?? 0;
        return `${i + 1}. ${name} - ${scoreVal}`;
    }).join('\n');

    this.add.text(config.width - 250, 20, highScoreText, {
        fontFamily: 'MetalSlugLatino',
        fontSize: '20px',
        fill: '#ffffff',
        align: 'left'
    });
}

function updateBackground(scene) {
    const bgCount = 5; // ← cambia este número según la cantidad de fondos que tengas
    const bgIndex = ((currentLevel - 1) % bgCount) + 1;
    const bgKey = `background${bgIndex}`;

    if (currentBackground) currentBackground.destroy(); // quitar fondo anterior

    currentBackground = scene.add.image(0, 0, bgKey)
        .setOrigin(0, 0)
        .setDisplaySize(config.width, config.height)
        .setDepth(-1);
}


function resetGame(scene) {
    score = 0; lives = 3; currentLevel = 1; isGameStarted = false; isGameOver = false; enemyDirection = 1;
    if (player) player.destroy();
    bullets.clear(true, true);
    enemies.clear(true, true);
    if (boss) boss.destroy();
    if (currentBackground) currentBackground.destroy();
    if (scoreText) scoreText.destroy();
    if (livesText) livesText.destroy();
    if (levelText) levelText.destroy();
    if (gameOverImage) {
    gameOverImage.destroy();
    gameOverImage = null;
    }
    if (gameOverText) gameOverText.destroy();
    if (restartButton) restartButton.destroy();

    startImage = scene.add.image(0, 0, 'start-bg').setOrigin(0, 0).setDisplaySize(config.width, config.height).setDepth(-1);
    startText = scene.add.text(config.width / 2, config.height - 150, 'Presiona ENTER', {
        fontFamily: 'MetalSlugLatino', fontSize: '80px', fill: '#ffffff'
    }).setOrigin(0.5);

    scene.tweens.add({ targets: startText, alpha: 0, ease: 'Linear', duration: 500, yoyo: true, repeat: -1 });
    scene.input.keyboard.once('keydown-ENTER', () => startGame.call(scene));
}


function getHighScores() {
    return JSON.parse(localStorage.getItem('highScores')) || [];
}

function showWarningScreen(message, callback) {
    const warningText = this.add.text(config.width / 2, config.height / 2, message, {
        fontFamily: 'MetalSlugLatino',
        fontSize: '64px',
        fill: '#ff0000',
        align: 'center'
    }).setOrigin(0.5);

    // No pausamos el juego para que el jugador pueda seguir disparando

    this.time.delayedCall(2500, () => {
        warningText.destroy();
        callback(); // Continúa con el jefe
    });
}


function spawnBoss(scene) {
    boss = scene.physics.add.image(config.width / 2, 150, 'boss');
    boss.setVelocityX(200 + currentLevel * 20).setCollideWorldBounds(true).setBounce(1, 0);
    fireDelay = 500;

    scene.physics.add.overlap(bullets, boss, handleBulletBossCollision, null, scene);
    scene.physics.add.overlap(boss, player, handleEnemyPlayerCollision, null, scene);
}

function spawnStandardEnemies(scene) {
    const cols = 2 + Math.floor(currentLevel / 4);
    const rows = 1 + Math.floor(currentLevel / 4);
    const spacingX = 80, spacingY = 70;
    const totalWidth = spacingX * (cols - 1);
    const startX = (config.width / 2) - (totalWidth / 2);
    fireDelay = 300;

    for (let row = 0; row < rows; row++) {
        for (let i = 0; i < cols; i++) {
            const enemy = enemies.create(startX + i * spacingX, 100 + row * spacingY, 'enemy');
            enemy.setVelocityY(15 + currentLevel);
            enemy.setCollideWorldBounds(true);
        }
    }

    enemySpeed = 50 + (currentLevel * 10);
    scene.physics.add.overlap(bullets, enemies, handleBulletEnemyCollision, null, scene);
    scene.physics.add.overlap(enemies, player, handleEnemyPlayerCollision, null, scene);
}
