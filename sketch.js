const { Engine, World, Bodies, Body, Constraint, Mouse, MouseConstraint, Events } = Matter;

let engine, world;
let apple, balloon, vehicle;
let appleConstraint, balloonConstraint;
let canvas;
let currentMode = 'apple'; // 'apple' or 'balloon'

let lastVelocityX = 0;
let measuredAccel = 0;

function setup() {
    const container = document.getElementById('canvas-container');
    canvas = createCanvas(container.offsetWidth, container.offsetHeight);
    canvas.parent(container);

    engine = Engine.create();
    world = engine.world;
    engine.gravity.y = 1; // Standard Earth gravity

    setupUI();
    createScene();

    Events.on(engine, 'beforeUpdate', physicsTick);
}

function setupUI() {
    const btnApple = document.getElementById('btnApple');
    const btnBalloon = document.getElementById('btnBalloon');

    const setMode = (mode) => {
        currentMode = mode;
        if (mode === 'apple') {
            btnApple.classList.replace('outline', 'primary');
            btnBalloon.classList.replace('primary', 'outline');
        } else {
            btnBalloon.classList.replace('outline', 'primary');
            btnApple.classList.replace('primary', 'outline');
        }
        // Wake up objects to settle smoothly if they were asleep
        Body.setAwake(apple.body, true);
        Body.setAwake(balloon.body, true);
    };

    btnApple.addEventListener('click', () => setMode('apple'));
    btnBalloon.addEventListener('click', () => setMode('balloon'));
}

function createScene() {
    World.clear(world, true);
    const cx = width / 2;
    const cy = height / 2;

    vehicle = Bodies.rectangle(cx, cy, 460, 320, {
        density: 0.2, // heavier so it's stable to drag
        frictionAir: 0.1, // drag slows it down when released
        isSensor: true, // Don't collide with items
        render: { visible: false }
    });

    apple = {
        body: Bodies.circle(cx, cy + 30, 25, { density: 0.05, frictionAir: 0.01, collisionFilter: { group: -1 } }),
        color: '#ff3b30', icon: '🍎', isBalloon: false
    };
    appleConstraint = Constraint.create({
        bodyA: vehicle, pointA: { x: 0, y: -130 },
        bodyB: apple.body, pointB: { x: 0, y: 0 },
        length: 160, stiffness: 1
    });

    balloon = {
        body: Bodies.circle(cx, cy - 30, 35, { density: 0.005, frictionAir: 0.03, collisionFilter: { group: -1 } }),
        color: '#ffcc00', icon: '🎈', isBalloon: true
    };
    balloonConstraint = Constraint.create({
        bodyA: vehicle, pointA: { x: 0, y: 130 },
        bodyB: balloon.body, pointB: { x: 0, y: 0 },
        length: 160, stiffness: 1
    });

    World.add(world, [
        vehicle, 
        apple.body, appleConstraint, 
        balloon.body, balloonConstraint
    ]);
    
    const mouse = Mouse.create(canvas.elt);
    const mConstraint = MouseConstraint.create(engine, {
        mouse: mouse,
        constraint: { stiffness: 0.2, render: { visible: false } }
    });
    // This allows mouse grabbing all bodies!
    World.add(world, mConstraint);
}

function physicsTick() {
    // 1. Constrain vehicle to roughly the horizontal middle track
    const cy = height / 2;
    Body.setPosition(vehicle, { x: vehicle.position.x, y: cy });
    // Prevent vertical velocity
    Body.setVelocity(vehicle, { x: vehicle.velocity.x, y: 0 });

    // Ensure it doesn't leave the screen entirely
    if (vehicle.position.x < 240) {
        Body.setPosition(vehicle, { x: 240, y: cy });
        if(vehicle.velocity.x < 0) Body.setVelocity(vehicle, { x: 0, y: 0 });
    }
    if (vehicle.position.x > width - 240) {
        Body.setPosition(vehicle, { x: width - 240, y: cy });
        if(vehicle.velocity.x > 0) Body.setVelocity(vehicle, { x: 0, y: 0 });
    }

    // 2. Measure Acceleration
    let rawAccel = vehicle.velocity.x - lastVelocityX;
    measuredAccel = measuredAccel * 0.7 + rawAccel * 0.3; // Responsive smoothing
    lastVelocityX = vehicle.velocity.x;

    // 3. Apple: completely handled by Matter.js inertia automatically!

    // 4. Balloon: needs upward buoyancy and forward pressure gradient
    const gScale = engine.gravity.y * engine.gravity.scale; 
    
    // Upward lift (overcomes gravity + adds upward pull)
    const buoyantY = -2.0 * balloon.body.mass * gScale; 
    
    // Forward lift (overcomes natural inertia and pushes forward)
    // LIFT_FACTOR calibrates how bouncy/responsive it is to dragging
    const LIFT_FACTOR = 0.002; 
    const buoyantX = balloon.body.mass * measuredAccel * LIFT_FACTOR;

    Body.applyForce(balloon.body, balloon.body.position, { x: buoyantX, y: buoyantY });
}

// Helper to draw a customizable arrow
function drawArrow(base, vec, myColor) {
    if (Math.abs(vec.x) < 2 && Math.abs(vec.y) < 2) return;
    push();
    stroke(myColor);
    strokeWeight(5);
    fill(myColor);
    translate(base.x, base.y);
    line(0, 0, vec.x, vec.y);
    rotate(vec.heading());
    let arrowSize = 12;
    translate(vec.mag() - arrowSize, 0);
    triangle(0, arrowSize * 0.7, 0, -arrowSize * 0.7, arrowSize, 0);
    pop();
}

function draw() {
    background('#f7f9fa');
    Engine.update(engine);

    const cx = vehicle.position.x;
    const cy = vehicle.position.y;

    // Draw the "Vehicle"
    rectMode(CENTER);
    
    // Wheels
    fill('#afafaf'); noStroke();
    circle(cx - 150, cy + 180, 50);
    circle(cx + 150, cy + 180, 50);

    // Car Body Frame
    fill('#ffffff');
    stroke('#e5e5e5');
    strokeWeight(12);
    rect(cx, cy, 460, 320, 32);

    // Minor windows / details
    stroke('#e5e5e5');
    strokeWeight(6);
    line(cx, cy - 160, cx, cy + 160); 
    
    // Abstract motion lines if moving fast
    if (Math.abs(vehicle.velocity.x) > 2) {
        stroke('#afafaf');
        strokeCap(ROUND);
        strokeWeight(4);
        drawingContext.setLineDash([15, 15]);
        let dir = Math.sign(vehicle.velocity.x);
        for(let i=0; i<4; i++) {
            let lx = cx - dir * 280 - (dir * (frameCount * Math.abs(vehicle.velocity.x) * 0.5 + i * 50) % 200);
            let ly = cy - 80 + i * 50;
            line(lx, ly, lx - dir * 60, ly);
        }
        drawingContext.setLineDash([]);
    }

    // Draw Active Object
    const activeObj = currentMode === 'apple' ? apple : balloon;
    const activeConstraint = currentMode === 'apple' ? appleConstraint : balloonConstraint;

    let pivotWorldX = activeConstraint.bodyA.position.x + activeConstraint.pointA.x;
    let pivotWorldY = activeConstraint.bodyA.position.y + activeConstraint.pointA.y;
    
    let pos = activeObj.body.position;

    // Draw String
    stroke('#cfcfcf');
    strokeWeight(3);
    line(pivotWorldX, pivotWorldY, pos.x, pos.y);

    // Draw Pivot point
    fill('#afafaf');
    noStroke();
    circle(pivotWorldX, pivotWorldY, 14);

    // Draw Body
    fill(activeObj.color);
    noStroke();
    circle(pos.x, pos.y, activeObj.isBalloon ? 70 : 50);

    // Draw Emoji Icon
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(activeObj.isBalloon ? 40 : 25);
    text(activeObj.icon, pos.x, pos.y + (activeObj.isBalloon ? 4 : 2)); 

    // Handle overlay vectors
    const showBreak = document.getElementById('showBreakdown').checked;
    const showVec = document.getElementById('showVectors').checked;

    if (showVec || showBreak) {
        // Apparent Accel of vehicle mapping (visual calibration)
        let a_G = measuredAccel / 1.5; // Drag sensitivity scale
        a_G = constrain(a_G, -2.5, 2.5); // Limit visual arrow length
        const g_G = 1.0;
        const VEC_SCALE = 60; // pixel size for 1.0 G visualization

        if (currentMode === 'apple') {
            if (showBreak) {
                drawArrow(pos, createVector(0, g_G * VEC_SCALE), '#3b82f6'); // Gravity (down)
                drawArrow(pos, createVector(-a_G * VEC_SCALE, 0), '#8b5cf6'); // Inertial force (opposes accel)
            }
            if (showVec) {
                drawArrow(pos, createVector(-a_G * VEC_SCALE, g_G * VEC_SCALE), '#ef4444'); // Resultant apparent gravity
            }
        } else {
            if (showBreak) {
                drawArrow(pos, createVector(0, -g_G * VEC_SCALE), '#3b82f6'); // Base Buoyancy vs gravity (up)
                drawArrow(pos, createVector(a_G * VEC_SCALE, 0), '#8b5cf6'); // Buoyancy vs inertia (follows accel)
            }
            if (showVec) {
                drawArrow(pos, createVector(a_G * VEC_SCALE, -g_G * VEC_SCALE), '#58cc02'); // Target net buoyant force 
            }
        }

        // Legends panel
        fill('#f7f9fa');
        stroke('#e5e5e5');
        strokeWeight(2);
        rectMode(CORNER);
        rect(15, 15, 240, (showBreak && showVec ? 130 : 80), 12);
        
        fill('#4b4b4b'); noStroke();
        textSize(14); textAlign(LEFT, TOP); textStyle(BOLD);
        let currentY = 25;
        if (showBreak) {
            fill('#3b82f6'); text(currentMode === 'apple' ? '↓ 重力' : '↑ 重力による浮力', 25, currentY); currentY += 22;
            fill('#8b5cf6'); text(currentMode === 'apple' ? '←→ 慣性力' : '←→ 圧力勾配による浮力', 25, currentY); currentY += 28;
        }
        if (showVec) {
            fill('#ef4444'); 
            if(currentMode === 'apple') {
                text('↘↙ 見かけの重力 (りんご)', 25, currentY); 
            } else {
                fill('#58cc02');
                text('↗↖ 風船にはたらく合力', 25, currentY);
            }
        }
    }
    
    // Hint text about dragging
    fill('#afafaf'); noStroke(); textAlign(CENTER, BOTTOM); textSize(20); textStyle(BOLD);
    text('⇧ 車をマウスでつかんで、左右に引っ張ってみよう！', width/2, height - 20);
}

function windowResized() {
    const container = document.getElementById('canvas-container');
    resizeCanvas(container.offsetWidth, container.offsetHeight);
    createScene();
}
