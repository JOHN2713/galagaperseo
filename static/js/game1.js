// game.js convertido en clase MainGameScene para integrarse con GamepadConfigScene

class MainGameScene extends Phaser.Scene {
    constructor() {
        super({ key: 'MainGameScene' });
    }

    init(data) {
        this.pad = data.pad || null;
        this.player = null;
        this.cursors = null;
        this.keyA = null;
        this.keyD = null;
        this.keySpace = null;
        this.bullets = null;
        this.enemies = null;
        this.restartButton = null;
        this.gameOverText = null;
        this.currentBackground = null;

        this.score = 0;
        this.lives = 3;
        this.currentLevel = 1;
        this.boss = null;
        this.bossHP = 0;
        this.enemySpeed = 50;
        this.enemyDirection = 1;
        this.isGameOver = false;
        this.lastFired = 0;
        this.fireDelay = 300;
    }

    preload() {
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
    }

    create() {
        this.currentBackground = this.add.image(0, 0, 'background1')
            .setOrigin(0, 0)
            .setDisplaySize(this.sys.game.config.width, this.sys.game.config.height)
            .setDepth(-1);

        this.player = this.physics.add.image(this.sys.game.config.width / 2, this.sys.game.config.height - 100, 'player');
        this.player.setCollideWorldBounds(true);

        this.cursors = this.input.keyboard.createCursorKeys();
        this.keyA = this.input.keyboard.addKey('A');
        this.keyD = this.input.keyboard.addKey('D');
        this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

        this.bullets = this.physics.add.group({ defaultKey: 'bullet', maxSize: 20 });
        this.enemies = this.physics.add.group();

        this.shootSound = this.sound.add('shoot');
        this.explosionSound = this.sound.add('explosion');

        this.scoreText = this.add.text(20, 20, 'Score: 0', { fontSize: '24px', fill: '#fff' });
        this.livesText = this.add.text(20, 50, 'Vidas: 3', { fontSize: '24px', fill: '#fff' });
        this.levelText = this.add.text(20, 80, 'Nivel: 1', { fontSize: '24px', fill: '#fff' });

        this.gameOverText = this.add.text(this.sys.game.config.width / 2, this.sys.game.config.height / 2, 'GAME OVER\nPresiona R o clic abajo', {
            fontSize: '48px', fill: '#ff0000', align: 'center'
        }).setOrigin(0.5).setVisible(false);

        this.restartButton = this.add.text(this.sys.game.config.width / 2, this.sys.game.config.height / 2 + 100, '🔁 Reiniciar', {
            fontSize: '32px', fill: '#ffffff', backgroundColor: '#000000', padding: { x: 20, y: 10 }
        }).setOrigin(0.5).setInteractive().setVisible(false);

        this.restartButton.on('pointerdown', () => {
            if (this.isGameOver) location.reload();
        });

        this.input.keyboard.on('keydown-R', () => {
            if (this.isGameOver) location.reload();
        });

        this.updateBackground();
        this.spawnEnemies();
    }

    update(time) {
        if (this.isGameOver) return;

        this.player.setVelocityX(0);

        // Teclado
        if (this.cursors.left.isDown || this.keyA.isDown) this.player.setVelocityX(-300);
        else if (this.cursors.right.isDown || this.keyD.isDown) this.player.setVelocityX(300);

        // Gamepad
        if (this.pad) {
            if (this.pad.left || this.pad.axes[0]?.getValue() < -0.1) this.player.setVelocityX(-300);
            else if (this.pad.right || this.pad.axes[0]?.getValue() > 0.1) this.player.setVelocityX(300);

            if (this.pad.buttons[0].pressed && time > this.lastFired + this.fireDelay) {
                this.shootBullet();
                this.lastFired = time;
            }
        }

        if (this.keySpace.isDown && time > this.lastFired + this.fireDelay) {
            this.shootBullet();
            this.lastFired = time;
        }

        this.bullets.children.iterate(bullet => {
            if (bullet && bullet.y < 0) bullet.destroy();
        });

        if (this.enemies.getChildren().length > 0 && this.currentLevel % 4 !== 0) {
            let reachedEdge = false;
            this.enemies.children.iterate(enemy => {
                if (!enemy || !enemy.active || !enemy.body) return;
                enemy.x += 0.5 * this.enemySpeed * this.enemyDirection * (1 / 60);
                if (enemy.x <= 50 || enemy.x >= this.sys.game.config.width - 50) reachedEdge = true;
                if (enemy.y > this.sys.game.config.height - 100) {
                    enemy.destroy();
                    this.lives--;
                    this.livesText.setText('Vidas: ' + this.lives);
                    if (this.lives <= 0) this.triggerGameOver();
                }
            });
            if (reachedEdge) this.enemyDirection *= -1;
        }

        if (this.boss && this.boss.active) {
            if (this.boss.y > this.sys.game.config.height - 100) {
                this.boss.destroy();
                this.lives--;
                this.livesText.setText('Vidas: ' + this.lives);
                if (this.lives <= 0) this.triggerGameOver();
            }
        }

        if (!this.isGameOver && this.enemies.countActive(true) === 0 && (!this.boss || !this.boss.active)) {
            this.currentLevel++;
            this.levelText.setText('Nivel: ' + this.currentLevel);
            this.updateBackground();
            this.spawnEnemies();
        }
    }

    shootBullet() {
        const bullet = this.bullets.get(this.player.x, this.player.y - 30);
        if (bullet) {
            bullet.setActive(true).setVisible(true);
            bullet.body.velocity.y = -500;
            this.shootSound.play();
        }
    }

    spawnEnemies() {
        if (this.currentLevel % 4 === 0) {
            this.boss = this.physics.add.image(this.sys.game.config.width / 2, 150, 'boss');
            const bossSpeed = 200 + (this.currentLevel * 20);
            this.boss.setVelocityX(bossSpeed);
            this.boss.setCollideWorldBounds(true);
            this.boss.setBounce(1, 0);
            this.fireDelay = 800;
            this.physics.add.overlap(this.bullets, this.boss, this.handleBulletBossCollision, null, this);
            this.physics.add.overlap(this.boss, this.player, this.handleEnemyPlayerCollision, null, this);
        } else {
            const cols = 2 + Math.floor(this.currentLevel / 2);
            const rows = 1 + Math.floor(this.currentLevel / 2);
            const spacingX = 80;
            const spacingY = 70;
            const totalWidth = spacingX * (cols - 1);
            const startX = (this.sys.game.config.width / 2) - (totalWidth / 2);
            this.fireDelay = 300;

            for (let row = 0; row < rows; row++) {
                for (let i = 0; i < cols; i++) {
                    const enemy = this.enemies.create(startX + i * spacingX, 100 + row * spacingY, 'enemy');
                    enemy.setVelocityY(15 + this.currentLevel * 2);
                    enemy.setCollideWorldBounds(true);
                }
            }

            this.enemySpeed = 50 + (this.currentLevel * 10);

            this.physics.add.overlap(this.bullets, this.enemies, this.handleBulletEnemyCollision, null, this);
            this.physics.add.overlap(this.enemies, this.player, this.handleEnemyPlayerCollision, null, this);
        }
    }

    handleBulletEnemyCollision(bullet, enemy) {
        bullet.destroy();
        enemy.destroy();
        this.explosionSound.play();
        this.score += 100;
        this.scoreText.setText('Score: ' + this.score);
    }

    handleEnemyPlayerCollision(player, enemy) {
        enemy.destroy();
        this.lives--;
        this.livesText.setText('Vidas: ' + this.lives);
        if (this.lives <= 0) this.triggerGameOver();
    }

    handleBulletBossCollision(bullet, bossEntity) {
        bullet.destroy();
        bossEntity.destroy();
        this.explosionSound.play();
        this.score += 500;
        this.scoreText.setText('Score: ' + this.score);
        this.currentLevel++;
        this.levelText.setText('Nivel: ' + this.currentLevel);
        this.updateBackground();
        this.spawnEnemies();
    }

    triggerGameOver() {
        this.isGameOver = true;
        this.player.disableBody(true, true);
        this.enemies.clear(true, true);
        if (this.boss) this.boss.destroy();
        this.gameOverText.setVisible(true);
        this.restartButton.setVisible(true);
    }

    updateBackground() {
        const bgKey = this.currentLevel % 3 === 1 ? 'background1' :
                      this.currentLevel % 3 === 2 ? 'background2' : 'background3';
        this.currentBackground.setTexture(bgKey);
    }
}

// Configuración del juego con ambas escenas
let config = {
    type: Phaser.AUTO,
    width: window.innerWidth,
    height: window.innerHeight,
    parent: 'game-container',
    physics: {
        default: 'arcade',
        arcade: { debug: false }
    },
    scene: [GamepadConfigScene, MainGameScene]
};

let game = new Phaser.Game(config);
