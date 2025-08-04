let config = {
    type: Phaser.AUTO,
    width: window.innerWidth,
    height: window.innerHeight,
    parent: 'game-container',
    physics: {
        default: 'arcade',
        arcade: { debug: false }
    },
    scene: {
        preload: preload,
        create: create,
        update: update
    }
};

let game = new Phaser.Game(config);

// Variables globales
let player, cursors, keyA, keyD, keySpace;
let bullets, enemies;
let restartButton, gameOverText, currentBackground;
let startImage, startText;

let score = 0;
let lives = 3;
let currentLevel = 1;
let boss, bossHP = 0;
let enemySpeed = 70;
let enemyDirection = 1;
let isGameOver = false;
let isGameStarted = false;
let lastFired = 0;
let fireDelay = 300;
let backgroundMusic;


let scoreText, livesText, levelText;

function preload() {
    this.load.image('start-bg', '/static/images/start-bg.png');
    this.load.image('background1', '/static/images/background1.png');
    this.load.image('background2', '/static/images/background2.png');
    this.load.image('background3', '/static/images/background3.png');
    this.load.image('player', '/static/images/player.png');
    this.load.image('bullet', '/static/images/bullet.png');
    this.load.image('enemy', '/static/images/enemy.png');
    this.load.image('boss', '/static/images/boss.png');

    this.load.audio('shoot', '/static/sounds/shoot.wav');
    this.load.audio('explosion', '/static/sounds/explosion.wav');
    this.load.audio('backgroundMusic', '/static/sounds/music.mp3');

}

function create() {
    startImage = this.add.image(0, 0, 'start-bg')
        .setOrigin(0, 0)
        .setDisplaySize(config.width, config.height)
        .setDepth(-1);

    startText = this.add.text(config.width / 2, config.height - 150, 'Presiona ENTER', {
        fontFamily: 'MetalSlugLatino',
        fontSize: '80px',
        fill: '#ffffff'
    }).setOrigin(0.5);
    this.tweens.add({
        targets: startText,
        alpha: 0,
        ease: 'Linear',
        duration: 500,
        yoyo: true,
        repeat: -1
    });
    if (!backgroundMusic) {
    backgroundMusic = this.sound.add('backgroundMusic', {
        loop: true,
        volume: 3.0
    });
    backgroundMusic.play();
    }
    this.input.keyboard.once('keydown-ENTER', () => {
        startGame.call(this);
    });
}

function startGame() {
    isGameStarted = true;

    startImage.destroy();
    startText.destroy();

    currentBackground = this.add.image(0, 0, 'background1')
        .setOrigin(0, 0)
        .setDisplaySize(config.width, config.height)
        .setDepth(-1);

    player = this.physics.add.image(config.width / 2, config.height - 100, 'player');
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

    gameOverText = this.add.text(config.width / 2, config.height / 2, 'GAME OVER\nPresiona R o clic abajo', {
        fontFamily: 'MetalSlugLatino', fontSize: '78px', fill: '#ff0000', align: 'center'
    }).setOrigin(0.5).setVisible(false);

    restartButton = this.add.text(config.width / 2, config.height / 2 + 100, 'Reiniciar', {
        fontFamily: 'MetalSlugLatino', fontSize: '32px', fill: '#ffffff', backgroundColor: '#000000', padding: { x: 20, y: 10 }
    }).setOrigin(0.5).setInteractive().setVisible(false);

    restartButton.on('pointerdown', () => {
        if (isGameOver) location.reload();
    });

    this.input.keyboard.on('keydown-R', () => {
        if (isGameOver) location.reload();
    });
    updateBackground(this);
    spawnEnemies(this);
}

function update() {
    if (!isGameStarted || isGameOver) return;

    player.setVelocityX(0);
    if (cursors.left.isDown || keyA.isDown) player.setVelocityX(-300);
    else if (cursors.right.isDown || keyD.isDown) player.setVelocityX(300);

    if (keySpace.isDown && this.time.now > lastFired + fireDelay) {
        shootBullet.call(this);
        lastFired = this.time.now;
    }

    bullets.children.iterate(bullet => {
        if (bullet && bullet.y < 0) bullet.destroy();
    });

    if (enemies.getChildren().length > 0 && currentLevel % 4 !== 0) {
        let reachedEdge = false;
        enemies.children.iterate(enemy => {
            if (!enemy || !enemy.active || !enemy.body) return;
            enemy.x += 0.5 * enemySpeed * enemyDirection * (1 / 60);
            if (enemy.x <= 50 || enemy.x >= config.width - 50) reachedEdge = true;
            if (enemy.y > config.height - 100) {
                enemy.destroy();
                lives--;
                livesText.setText('Vidas: ' + lives);
                if (lives <= 0) triggerGameOver.call(this);
            }
        });
        if (reachedEdge) enemyDirection *= -1;
    }

    if (boss && boss.active && boss.y > config.height - 100) {
        boss.destroy();
        lives--;
        livesText.setText('Vidas: ' + lives);
        if (lives <= 0) triggerGameOver.call(this);
    }

    if (!isGameOver && enemies.countActive(true) === 0 && (!boss || !boss.active)) {
        currentLevel++;
        levelText.setText('Nivel: ' + currentLevel);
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
        boss = scene.physics.add.image(config.width / 2, 150, 'boss');
        let bossSpeed = 200 + (currentLevel * 20);
        boss.setVelocityX(bossSpeed);
        boss.setCollideWorldBounds(true);
        boss.setBounce(1, 0);
        fireDelay = 800;
        scene.physics.add.overlap(bullets, boss, handleBulletBossCollision, null, scene);
        scene.physics.add.overlap(boss, player, handleEnemyPlayerCollision, null, scene);
    } else {
        const cols = 2 + Math.floor(currentLevel / 4);
        const rows = 1 + Math.floor(currentLevel / 4);
        const spacingX = 80;
        const spacingY = 70;
        const totalWidth = spacingX * (cols - 1);
        const startX = (config.width / 2) - (totalWidth / 2);
        fireDelay = 300;

        for (let row = 0; row < rows; row++) {
            for (let i = 0; i < cols; i++) {
                const enemy = enemies.create(startX + i * spacingX, 100 + row * spacingY, 'enemy');
                enemy.setVelocityY(50 + currentLevel * 5);
                enemy.setCollideWorldBounds(true);
            }
        }

        enemySpeed = 150 + (currentLevel * 10);
        scene.physics.add.overlap(bullets, enemies, handleBulletEnemyCollision, null, scene);
        scene.physics.add.overlap(enemies, player, handleEnemyPlayerCollision, null, scene);
    }
}

function handleBulletEnemyCollision(bullet, enemy) {
    bullet.destroy();
    enemy.destroy();
    this.explosionSound.play();
    score += 100;
    scoreText.setText('Score: ' + score);
}

function handleEnemyPlayerCollision(player, enemy) {
    enemy.destroy();
    lives--;
    livesText.setText('Vidas: ' + lives);
    if (lives <= 0) triggerGameOver.call(this);
}

function handleBulletBossCollision(bullet, bossEntity) {
    bullet.destroy();
    bossEntity.destroy();
    this.explosionSound.play();
    score += 500;
    scoreText.setText('Score: ' + score);
    currentLevel++;
    levelText.setText('Nivel: ' + currentLevel);
    updateBackground(this);
    spawnEnemies(this);
}

function triggerGameOver() {
    isGameOver = true;
    player.disableBody(true, true);
    enemies.clear(true, true);
    if (boss) boss.destroy();

    if (backgroundMusic && backgroundMusic.isPlaying) {
        backgroundMusic.stop();
    }

    gameOverText.setVisible(true);
    restartButton.setVisible(true);
}

function updateBackground(scene) {
    const bgKey = currentLevel % 3 === 1 ? 'background1' :
                  currentLevel % 3 === 2 ? 'background2' : 'background3';
    currentBackground.setTexture(bgKey)
    .setOrigin(0, 0)
        .setDisplaySize(config.width, config.height)
        .setDepth(-1);
}

this.add.text(x, y, 'Texto', {
  fontFamily: 'MetalSlugLatino',
  fontSize: '24px',
  fill: '#fff'
});
