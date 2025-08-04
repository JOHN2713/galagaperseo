class GamepadConfigScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GamepadConfigScene' });
    }

    create() {
        this.add.text(config.width / 2, 100, 'Configuración de Control', {
            fontSize: '32px',
            fill: '#ffffff'
        }).setOrigin(0.5);

        this.infoText = this.add.text(config.width / 2, 200, 'Conecta y presiona cualquier botón...', {
            fontSize: '24px',
            fill: '#ffffff'
        }).setOrigin(0.5);

        this.pad = null;
        this.entered = false;

        this.input.gamepad.once('connected', pad => {
            this.pad = pad;
            this.showGamepadInfo(pad);
        });

        // ✅ fallback en caso de que no dispare el evento
        if (this.input.gamepad.total > 0) {
            this.pad = this.input.gamepad.getPad(0);
            if (this.pad) this.showGamepadInfo(this.pad);
        }
    }

    showGamepadInfo(pad) {
        const text = `Mando conectado: ${pad.id}\n\n` +
                     `Botón A (0): Disparo\n` +
                     `Stick Izq / D-Pad: Movimiento\n` +
                     `Botón START (9): Iniciar`;

        this.infoText.setText(text);

        this.add.text(config.width / 2, config.height - 100, 'Presiona A o START para comenzar', {
            fontSize: '20px',
            fill: '#00ff00'
        }).setOrigin(0.5);
    }

    update() {
        if (!this.pad && this.input.gamepad.total > 0) {
            this.pad = this.input.gamepad.getPad(0);
            if (this.pad) this.showGamepadInfo(this.pad);
        }

        if (this.pad && !this.entered) {
            if (this.pad.buttons[0].pressed || this.pad.buttons[9].pressed) {
                this.entered = true;
                this.scene.start('MainGameScene', { pad: this.pad });
            }
        }
    }
}