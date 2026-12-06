// INICIJALIYACIJA WEBGLA-A
const canvas = document.getElementById("space");
const gl = canvas.getContext("webgl");

if(!gl) {
    throw new Error("WebGL nije dostupan.");
}

//REZOLUCIJA I VIEWPORT
canvas.width = innerWidth;
canvas.height = innerHeight;
gl.viewport(0, 0, canvas.width, canvas.height);

gl.clearColor(0.0, 0.0, 0.0, 1.0);
gl.clear(gl.COLOR_BUFFER_BIT);

//VERTEX SHADER
const vertexShaderSource = `
    attribute vec2 a_position;
    attribute float a_size;
    attribute float a_phase;

    uniform float u_time;
    varying float v_brightness;

    void main() {
        gl_Position = vec4(a_position, 0.0, 1.0);
        gl_PointSize = a_size;

        v_brightness = 0.55 + 0.45 * sin(u_time * 2.0 + a_phase);
    }
`;

//FRAGMENT SHADER
const fragmentShaderSource = `
    precision mediump float;
    varying float v_brightness;

    void main() {
        float dist = distance(
            gl_PointCoord,
            vec2(0.5, 0.5)
        );

        if(dist > 0.5) {
            discard;
        }

        gl_FragColor = vec4(
            v_brightness,
            v_brightness,
            v_brightness, 
            1.0
        );
    }
`;

//KOMPAJLIRANJE SHADER-A
function createShader(type, source) {
    const shader = gl.createShader(type);

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if(!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    return shader;
}

//KOMPAJLIRANJE SHADER-A
const vertexShader = createShader(
    gl.VERTEX_SHADER,
    vertexShaderSource
);

const fragmentShader = createShader(
    gl.FRAGMENT_SHADER,
    fragmentShaderSource
);

if(!vertexShader || !fragmentShader) {
    throw new Error("Kompajliranje shader-a nije uspelo.")
}

//KREIRANJE I POVEZIVANJE PROGRAMA
const program = gl.createProgram();

gl.attachShader(program, vertexShader);
gl.attachShader(program, fragmentShader);

gl.linkProgram(program);

if(!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);

    throw new Error("Povezivanje sahder programa nije uspelo.")
}

gl.useProgram(program); //AKTIVIRANJE PROGRAMA

const starCount = 1000;

const positions = [];
const sizes = [];
const phases = [];

for(let i = 0; i < starCount; i++) {
    positions.push(
        Math.random() * 2 - 1,
        Math.random() * 2 - 1
    );
    sizes.push(Math.random() * 3 + 1);
    phases.push(Math.random() * 2 * Math.PI);
}

function CreateAttributeBuffer(name, data, size) {
    const buffer = gl.createBuffer();

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);

    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array(data),
        gl.STATIC_DRAW
    );

    const location = gl.getAttribLocation(program, name);

    gl.vertexAttribPointer(
        location,
        size,
        gl.FLOAT,
        false, 
        0,
        0
    );

    gl.enableVertexAttribArray(location);

    return buffer;
}

CreateAttributeBuffer("a_position", positions, 2);
CreateAttributeBuffer("a_size", sizes, 1);
CreateAttributeBuffer("a_phase", phases, 1);

const timeLocation = gl.getUniformLocation(program, "u_time");

function render(time) {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(timeLocation, time * 0.001);
    gl.drawArrays(gl.POINTS, 0, starCount);
    requestAnimationFrame(render);
}

requestAnimationFrame(render);