const planetCanvas = document.getElementById("planets");

const planetGL = planetCanvas.getContext("webgl", {alpha:true});

if(!planetGL) {
    throw new Error("WebGL nije dostupan.");
}

planetCanvas.width = window.innerWidth;
planetCanvas.height = window.innerHeight;

planetGL.viewport (
    0,0,
    planetCanvas.width,
    planetCanvas.height
);

planetGL.clearColor(0.0, 0.0, 0.0, 0.0);
planetGL.clear(planetGL.COLOR_BUFFER_BIT);

//VERTEX SHADER ZA PLANETE
const planetVertexShaderSource = `
    attribute vec3 a_position;
    attribute vec2 a_texCoord;
    uniform mat4 u_modelMatrix;
    uniform mat4 u_projectionMatrix;
    varying mediump vec2 v_texCoord;

    void main() {
        gl_Position = u_projectionMatrix * u_modelMatrix * vec4(a_position, 1.0);
        v_texCoord = a_texCoord;
    }

`;

//FRAGMENT SHADER ZA PLANETE
const planetFragmentShaderSource = `
    precision mediump float;
    varying mediump vec2 v_texCoord;

    void main() {
        gl_FragColor = vec4(
            v_texCoord.x,
            v_texCoord.y,
            0.0,
            1.0
        );
    }
`;

//KOMPAJLIRANJE SHADER-A
function createPlanetShader(type, source) {
    const shader = planetGL.createShader(type);

    planetGL.shaderSource(shader, source);
    planetGL.compileShader(shader);

    if(!planetGL.getShaderParameter(
        shader, planetGL.COMPILE_STATUS
    )) {
        console.error(planetGL.getShaderInfoLog(shader));
        planetGL.deleteShader(shader);
        return null;
    }
    return shader;
}

const planetVertexShader = createPlanetShader(
    planetGL.VERTEX_SHADER,
    planetVertexShaderSource
);

const planetFragmentShader = createPlanetShader(
    planetGL.FRAGMENT_SHADER,
    planetFragmentShaderSource
);

if(!planetVertexShader || !planetFragmentShader) {
    throw new Error("Kompajliranje sahder-a nije uspelo.");
}

//KREIRANJE SHADER PROGRAMA
const planetProgram = planetGL.createProgram();

planetGL.attachShader(planetProgram, planetVertexShader);
planetGL.attachShader(planetProgram, planetFragmentShader);

planetGL.linkProgram(planetProgram);

if(!planetGL.getProgramParameter(
    planetProgram, planetGL.LINK_STATUS
)) {
    console.error(planetGL.getProgramInfoLog(planetProgram));
    planetGL.deleteProgram(planetProgram);

    throw new Error("Povezivanje shader programa nije uspelo.");
}

planetGL.useProgram(planetProgram);

//GENERISANJE GEOMETRIJE SFERE
function createSphere(radius, latitudeBands, longitudeBands) {
    const vertices = [];
    const texCoords = [];
    const indices = [];

//GENERISANJE VERTEKSA
    for(let lat = 0; lat <= latitudeBands; lat++) {
        const theta = lat * Math.PI / latitudeBands;
        for(let lon = 0; lon <= longitudeBands; lon++) {
            const phi = lon * 2 * Math.PI / longitudeBands;

            const x = radius * Math.sin(theta) * Math.cos(phi);
            const y = radius * Math.cos(theta);
            const z = radius * Math.sin(theta) * Math.sin(phi);

            vertices.push(x,y,z);

            const u = lon / longitudeBands;
            const v = 1 - lat / latitudeBands;

            texCoords.push(u,v);

        }
    }

    //FORMIRANJE TROUGLOVA
    for(let lat = 0; lat < latitudeBands; lat++) {
        for(let lon = 0; lon < longitudeBands; lon++) {
            const first = lat * (longitudeBands + 1) + lon;
            const second = first + longitudeBands + 1;

            indices.push(first, second, first + 1);
            indices.push(second, second + 1, first + 1);
        }
    }
    return { vertices, texCoords,indices };
}

function identityMatrix() {
    return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1
    ]);
}

function scaleMatrix(sx, sy, sz) {
    return new Float32Array([
        sx, 0, 0, 0,
        0, sy, 0, 0,
        0, 0, sz, 0,
        0, 0, 0, 1
    ]);
}

function translateMatrix(tx, ty, tz) {
    return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        tx, ty, tz, 1
    ]);
}

function multiplyMatrix(a, b) {
    const result = new Float32Array(16);

    for(let col = 0; col < 4; col++) {
        for(let row = 0; row < 4; row++) {
            for(let k = 0; k < 4; k++) {

                result[col * 4 + row] +=
                a[k * 4 + row] * 
                b[col * 4 + k];
            }
        }
    }
    return result;
}

function rotationYMatrix(angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);

    return new Float32Array([
        c, 0, -s, 0,
        0, 1, 0, 0, 
        s, 0, c, 0,
        0, 0, 0, 1
    ]);
}

function perspective(fovy, aspect, near, far) {
    const f = 1.0 / Math.tan(fovy/2);
    const nf = 1 / (near - far);

    return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0
    ]);
}

const sphere = createSphere(1, 40, 40);

//KREIRANJE BAFERA ZA VERTEKSE
const positionBuffer = planetGL.createBuffer();

planetGL.bindBuffer(
    planetGL.ARRAY_BUFFER,
    positionBuffer
);

planetGL.bufferData(
    planetGL.ARRAY_BUFFER,
    new Float32Array(sphere.vertices),
    planetGL.STATIC_DRAW
);

//KREIRANJE INDEKSNOG BAFERA
const indexBuffer = planetGL.createBuffer();

planetGL.bindBuffer(
    planetGL.ELEMENT_ARRAY_BUFFER,
    indexBuffer
);

planetGL.bufferData(
    planetGL.ELEMENT_ARRAY_BUFFER,
    new Uint16Array(sphere.indices),
    planetGL.STATIC_DRAW
);

planetGL.bindBuffer(
    planetGL.ARRAY_BUFFER,
    positionBuffer
);

const positionLocation = planetGL.getAttribLocation(
    planetProgram,
    "a_position"
);

planetGL.vertexAttribPointer(
    positionLocation,
    3,
    planetGL.FLOAT,
    false,
    0,
    0
);

planetGL.enableVertexAttribArray(positionLocation);

//BAFER ZA UV KOORDINATE
const texCoordBufer = planetGL.createBuffer();

planetGL.bindBuffer(
    planetGL.ARRAY_BUFFER,
    texCoordBufer
);

planetGL.bufferData(
    planetGL.ARRAY_BUFFER,
    new Float32Array(sphere.texCoords),
    planetGL.STATIC_DRAW
);

const texCoordLocation = planetGL.getAttribLocation(
    planetProgram,
    "a_texCoord"
);

planetGL.vertexAttribPointer(
    texCoordLocation,
    2,
    planetGL.FLOAT,
    false,
    0,
    0,
);

planetGL.enableVertexAttribArray(texCoordLocation);

planetGL.enable(planetGL.DEPTH_TEST);

const modelMatrixLocation = planetGL.getUniformLocation(
    planetProgram,
    "u_modelMatrix"
);

const projectionMatrixLocation = planetGL.getUniformLocation(
    planetProgram,
    "u_projectionMatrix"
);

function renderPlanet(time) {
    const width = window.innerWidth;
    const height = window.innerHeight;

    if(planetCanvas.width !== width ||
        planetCanvas.height !==height
    ) {
        planetCanvas.width = width;
        planetCanvas.height = height;
    }

    planetGL.viewport(0, 0, width, height);

    planetGL.clear(
        planetGL.COLOR_BUFFER_BIT |
        planetGL.DEPTH_BUFFER_BIT
    );

const projection = perspective(
    Math.PI / 4,
    planetCanvas.width / planetCanvas.height,
    0.1,
    100
);

const scaling = scaleMatrix(1, 1, 1);
const translation = translateMatrix(0, 0, -5);
const rotation = rotationYMatrix(time * 0.0005);
const modelMatrix = multiplyMatrix(
    translation,
    multiplyMatrix(rotation, scaling)
);

planetGL.uniformMatrix4fv(
    projectionMatrixLocation,
    false, 
    projection
);

planetGL.uniformMatrix4fv(
    modelMatrixLocation,
    false,
    modelMatrix
);

//ISCRTAVANJE PLANETE

planetGL.drawElements(
    planetGL.TRIANGLES,
    sphere.indices.length,
    planetGL.UNSIGNED_SHORT,
    0
);
    requestAnimationFrame(renderPlanet);
}
    requestAnimationFrame(renderPlanet);
