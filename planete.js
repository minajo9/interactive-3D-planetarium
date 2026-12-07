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
    uniform sampler2D u_texture;

    void main() {
        gl_FragColor = texture2D(
            u_texture,
            v_texCoord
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

//GENERISANJE GEOMETRIJE PRSTENA
function createRing(innerRadius, outerRadius, segments) {

    const vertices = [];
    const texCoords = [];
    const indices = [];

    for (let i = 0; i <= segments; i++) {

        const phi = i * 2 * Math.PI / segments;

        const c = Math.cos(phi);
        const s = Math.sin(phi);

        //UNUTRASNJI VERTEKS
        vertices.push(
            innerRadius * c,
            0, 
            innerRadius * s
        );

        //SPOLJASNJI VERTEKS
        vertices.push(
            outerRadius * c,
            0,
            outerRadius * s
        );

        texCoords.push(0, i / segments);
        texCoords.push(1, i / segments);
    }
    for (let i = 0; i < segments; i++) {
        const first = 2 * i;

        indices.push(
            first,
            first + 2,
            first + 1
        );

        indices.push(
            first + 1,
            first + 2,
            first + 3
        );
    }
    return { vertices, texCoords, indices };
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
                result[col * 4 + row] += a[k * 4 + row] * b[col * 4 + k];
            }
        }
    }
    return result;
}

function multiplyMatrixVector(matrix, vector) {
    const result = new Float32Array(4);

    for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
            result[row] += matrix[col * 4 + row] * vector[col];
        }
    }
    return result;
}

function projectToScreen(position, projection, width, height) {
    const vector = [
        position[0],
        position[1],
        position[2],
        1.0
    ];

    const clip = multiplyMatrixVector(
        projection,
        vector
    );

    const ndcX = clip[0] / clip[3];
    const ndcY = clip[1] / clip[3];

    const screenX = (ndcX + 1) / 2 * width;
    const screenY = (1 - ndcY) / 2 * height;

    return {
        x: screenX,
        y: screenY
    };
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

function rotationXMatrix(angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);

    return new Float32Array([
        1, 0, 0, 0,
        0, c, s, 0,
        0, -s, c, 0,
        0, 0, 0, 1
    ]);
}

function rotationZMatrix(angle) {

    const c = Math.cos(angle);
    const s = Math.sin(angle);

    return new Float32Array([
         c, s, 0, 0,
        -s, c, 0, 0,
         0, 0, 1, 0,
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

const ring = createRing(0.85, 1.4, 100);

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
const texCoordBuffer = planetGL.createBuffer();

planetGL.bindBuffer(
    planetGL.ARRAY_BUFFER,
    texCoordBuffer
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

//BAFERI ZA SATURNOV PRSTEN
const ringPositionBuffer = planetGL.createBuffer();

planetGL.bindBuffer(
    planetGL.ARRAY_BUFFER,
    ringPositionBuffer
);

planetGL.bufferData(
    planetGL.ARRAY_BUFFER,
    new Float32Array(ring.vertices),
    planetGL.STATIC_DRAW
);

const ringTexCoordBuffer = planetGL.createBuffer();

planetGL.bindBuffer(
    planetGL.ARRAY_BUFFER,
    ringTexCoordBuffer
);

planetGL.bufferData(
    planetGL.ARRAY_BUFFER,
    new Float32Array(ring.texCoords),
    planetGL.STATIC_DRAW
);

const ringIndexBuffer = planetGL.createBuffer();

planetGL.bindBuffer(
    planetGL.ELEMENT_ARRAY_BUFFER,
    ringIndexBuffer
);

planetGL.bufferData(
    planetGL.ELEMENT_ARRAY_BUFFER,
    new Uint16Array(ring.indices),
    planetGL.STATIC_DRAW
);

planetGL.enable(planetGL.DEPTH_TEST);

const modelMatrixLocation = planetGL.getUniformLocation(
    planetProgram,
    "u_modelMatrix"
);

const projectionMatrixLocation = planetGL.getUniformLocation(
    planetProgram,
    "u_projectionMatrix"
);

//UCITAVANJE TEKSTURE
function loadTexture(path) {
    const texture = planetGL.createTexture();

    planetGL.bindTexture(
        planetGL.TEXTURE_2D,
        texture
    );

    planetGL.texParameteri(
        planetGL.TEXTURE_2D,
        planetGL.TEXTURE_WRAP_S,
        planetGL.CLAMP_TO_EDGE
    );

    planetGL.texParameteri(
        planetGL.TEXTURE_2D,
        planetGL.TEXTURE_WRAP_T,
        planetGL.CLAMP_TO_EDGE
    );

    planetGL.texParameteri(
        planetGL.TEXTURE_2D,
        planetGL.TEXTURE_MIN_FILTER,
        planetGL.LINEAR
    );

    planetGL.texParameteri(
        planetGL.TEXTURE_2D,
        planetGL.TEXTURE_MAG_FILTER,
        planetGL.LINEAR
    );

//UCITAVANJE SLIKEA
    const image = new Image();

    image.onload = function() {

    planetGL.bindTexture(
        planetGL.TEXTURE_2D,
        texture
    );

    planetGL.pixelStorei(
        planetGL.UNPACK_FLIP_Y_WEBGL,
        true
    );

    planetGL.texImage2D(
        planetGL.TEXTURE_2D,
        0,
        planetGL.RGBA,
        planetGL.RGBA,
        planetGL.UNSIGNED_BYTE,
        image
    );

    console.log("Slika je ucitana.", path);
};

    image.onerror = function() {
        console.error("Greska pri ucitavanju slike.", path);
    };

    image.src = path;

    return texture;
}

const planets = [
    {
        name: "Sunce",
        texture: loadTexture("teksture/sunce.jpg"),
        radius: 1.0,
        position: [-6.1, 0, -20],
        rotationSpeed: 0.0002
    },
    {
        name: "Merkur",
        texture: loadTexture("teksture/merkur.jpg"),
        radius: 0.15,
        position: [-4.5, 0, -20],
        rotationSpeed: 0.0002
    },
    {
        name: "Venera",
        texture: loadTexture("teksture/venera.jpg"),
        radius: 0.30,
        position: [-3.7, 0, -20],
        rotationSpeed: 0.0002
    },
    {
        name: "Zemlja",
        texture: loadTexture("teksture/zemlja.jpg"),
        radius: 0.35,
        position: [-2.7, 0, -20],
        rotationSpeed: 0.0005
    },
    {
        name: "Mars",
        texture: loadTexture("teksture/mars.jpg"),
        radius: 0.20,
        position: [-1.8, 0, -20],
        rotationSpeed: 0.0002
    },
    {
        name: "Jupiter",
        texture: loadTexture("teksture/jupiter.jpg"),
        radius: 0.85,
        position: [-0.4, 0, -20],
        rotationSpeed: 0.0002
    },
    {
        name: "Saturn",
        texture: loadTexture("teksture/saturn.jpg"),
        radius: 0.70,
        position: [2.7, 0, -20],
        rotationSpeed: 0.001
    },
    {
        name: "Uran",
        texture: loadTexture("teksture/uran.jpg"),
        radius: 0.45,
        position: [5.1, 0, -20],
        rotationSpeed: 0.05
    },
    {
        name: "Neptun",
        texture: loadTexture("teksture/neptun.jpg"),
        radius: 0.43,
        position: [6.6, 0, -20],
        rotationSpeed: 0.0002
    }
];

//KREIRANJE NAZIVA PLANETA
const labelsContainer = document.getElementById("planet-labels");

for (const planet of planets) {

    const label = document.createElement("div");
    label.className = "planet-label";
    label.textContent = planet.name;
    labelsContainer.appendChild(label);
    planet.label = label;
}

const ringTexture = loadTexture("teksture/saturnprsten.png");

const textureLocation = planetGL.getUniformLocation(
    planetProgram,
    "u_texture"
);

function bindGeometry(posBuffer, uvBuffer, indBuffer) {
   
    planetGL.bindBuffer(
        planetGL.ARRAY_BUFFER,
        posBuffer
    );

    planetGL.vertexAttribPointer(
        positionLocation,
        3,
        planetGL.FLOAT,
        false,
        0,
        0
    );

    planetGL.bindBuffer(
        planetGL.ARRAY_BUFFER,
        uvBuffer
    );

    planetGL.vertexAttribPointer(
        texCoordLocation,
        2,
        planetGL.FLOAT,
        false,
        0,
        0
    );

    planetGL.bindBuffer(
        planetGL.ELEMENT_ARRAY_BUFFER,
        indBuffer
    );
}

//ISCRTAVANJE SATURNOVOG PRSTENA
function drawRing(planet) {
    bindGeometry(
        ringPositionBuffer,
        ringTexCoordBuffer,
        ringIndexBuffer
    );

    const translation = translateMatrix(
        planet.position[0],
        planet.position[1],
        planet.position[2]
    );

    const rotationX = rotationXMatrix(
        35 * Math.PI / 180
    );

    const rotationZ = rotationZMatrix(
        15 * Math.PI / 180
    );

    const rotation = multiplyMatrix(
        rotationZ,
        rotationX
    );

    const ringScale = planet.radius / 0.70;

    const scaling = scaleMatrix(
        ringScale,
        ringScale,
        ringScale
    );

    const modelMatrix = multiplyMatrix(
        translation,
        multiplyMatrix(rotation, scaling)
    );

    planetGL.uniformMatrix4fv(
        modelMatrixLocation,
        false,
        modelMatrix
    );

    planetGL.activeTexture(planetGL.TEXTURE0);

    planetGL.bindTexture(
        planetGL.TEXTURE_2D,
        ringTexture
    );

    planetGL.uniform1i(textureLocation, 0);

    planetGL.enable(planetGL.BLEND);

    planetGL.blendFuncSeparate(
        planetGL.SRC_ALPHA,
        planetGL.ONE_MINUS_SRC_ALPHA,
        planetGL.ONE,
        planetGL.ONE_MINUS_SRC_ALPHA
    );

    planetGL.depthMask(false);

    planetGL.drawElements(
        planetGL.TRIANGLES,
        ring.indices.length,
        planetGL.UNSIGNED_SHORT,
        0
    );

    planetGL.depthMask(true);

    planetGL.disable(planetGL.BLEND);
}


//ISCRTAVANJE PLANETE
function drawPlanet(planet, time) {

    bindGeometry(
        positionBuffer,
        texCoordBuffer,
        indexBuffer
    );

    const scaling = scaleMatrix(
        planet.radius,
        planet.radius,
        planet.radius
    );

    const translation = translateMatrix(
        planet.position[0],
        planet.position[1],
        planet.position[2]
    );

    const rotation = rotationYMatrix(
        time * planet.rotationSpeed
    );

    const modelMatrix = multiplyMatrix(
        translation,
        multiplyMatrix(rotation, scaling)
    );

    planetGL.uniformMatrix4fv(
        modelMatrixLocation,
        false,
        modelMatrix
    );

    planetGL.activeTexture(planetGL.TEXTURE0);

    planetGL.bindTexture(
        planetGL.TEXTURE_2D,
        planet.texture
    );

    planetGL.uniform1i(textureLocation, 0);

    planetGL.drawElements(
        planetGL.TRIANGLES,
        sphere.indices.length,
        planetGL.UNSIGNED_SHORT,
        0
    );
}

function updatePlanetLabels(projection, width, height) {
    for (const planet of planets) {

        const screenPosition = projectToScreen([
            planet.position[0],
            -1.3,
            planet.position[2]
        ],
            projection,
            width,
            height
    );
        planet.label.style.left = screenPosition.x + "px";
        planet.label.style.top = screenPosition.y + "px";
    }
}

function updatePlanetScreenPositions(projection, width, height) {
    for (const planet of planets) {
        const center = projectToScreen(
            planet.position,
            projection,
            width,
            height
        );

        const edge = projectToScreen([
            planet.position[0] + planet.radius,
            planet.position[1],
            planet.position[2]
       ],
            projection,
            width,
            height
     );
        planet.screenX = center.x;
        planet.screenY = center.y;

        planet.screenRadius = Math.abs(edge.x - center.x);
    }
}

const planetData = {

    "Sunce": {
        type: "Zvezda",
        description: "Centralna zvezda Solarnog sistema koja predstavlja glavni izvor svetlosti i energije za planete.",
        diameter: "1.392.700 km",
        distance: "0 km",
        orbit: "—",
        rotation: "Oko 25 dana na ekvatoru"
    },

    "Merkur": {
        type: "Terestrička planeta",
        description: "Najmanja planeta Solarnog sistema i planeta najbliža Suncu. Njenu površinu karakterišu brojni krateri.",
        diameter: "4.879 km",
        distance: "57,9 miliona km",
        orbit: "88 dana",
        rotation: "58,6 dana"
    },

    "Venera": {
        type: "Terestrička planeta",
        description: "Najtoplija planeta Solarnog sistema zbog guste atmosfere bogate ugljen-dioksidom i izraženog efekta staklene bašte.",
        diameter: "12.104 km",
        distance: "108,2 miliona km",
        orbit: "224,7 dana",
        rotation: "243 dana (retrogradno)"
    },

    "Zemlja": {
        type: "Terestrička planeta",
        description: "Treća planeta od Sunca i jedina poznata planeta na kojoj postoji život. Veći deo njene površine prekriven je vodom.",
        diameter: "12.742 km",
        distance: "149,6 miliona km",
        orbit: "365,25 dana",
        rotation: "23 h 56 min"
    },

    "Mars": {
        type: "Terestrička planeta",
        description: "Poznat kao Crvena planeta zbog prisustva oksida gvožđa na površini. Na njemu se nalazi najveći vulkan Solarnog sistema, Olympus Mons.",
        diameter: "6.779 km",
        distance: "227,9 miliona km",
        orbit: "687 dana",
        rotation: "24 h 37 min"
    },

    "Jupiter": {
        type: "Gasoviti džin",
        description: "Najveća planeta Solarnog sistema, prepoznatljiva po Velikoj crvenoj pegi, ogromnoj i dugotrajnoj oluji.",
        diameter: "139.820 km",
        distance: "778,6 miliona km",
        orbit: "11,86 godina",
        rotation: "9 h 56 min"
    },

    "Saturn": {
        type: "Gasoviti džin",
        description: "Planeta poznata po svom izraženom sistemu prstenova, koji se najvećim delom sastoje od čestica leda i kamenog materijala.",
        diameter: "116.460 km",
        distance: "1,43 milijarde km",
        orbit: "29,45 godina",
        rotation: "Oko 10,7 sati"
    },

    "Uran": {
        type: "Ledeni džin",
        description: "Planeta sa izrazito nagnutom osom rotacije. Njena plavozelena boja posledica je prisustva metana u atmosferi.",
        diameter: "50.724 km",
        distance: "2,87 milijardi km",
        orbit: "84 godine",
        rotation: "Oko 17,2 sata (retrogradno)"
    },

    "Neptun": {
        type: "Ledeni džin",
        description: "Najudaljenija planeta od Sunca, karakteristična po veoma snažnim vetrovima i dinamičnoj atmosferi.",
        diameter: "49.244 km",
        distance: "4,50 milijardi km",
        orbit: "164,8 godina",
        rotation: "Oko 16,1 sati"
    }
};

const infoPanel = document.getElementById("planet-info");

let selectedPlanet = null;
let focusProgress = 0;
let previousTime = null;

function lerp(start, end, t) {
    return start + (end - start) * t;
}

function showPlanetInfo(planet) {
    const data = planetData[planet.name];

    if(!data) {
        return;
    }

    selectedPlanet = planet;

    document.getElementById("info-name").textContent = planet.name;
    document.getElementById("info-type").textContent = data.type;
    document.getElementById("info-description").textContent = data.description;
    document.getElementById("info-diameter").textContent = data.diameter;
    document.getElementById("info-distance").textContent = data.distance;
    document.getElementById("info-orbit").textContent = data.orbit;
    document.getElementById("info-rotation").textContent = data.rotation;

    infoPanel.classList.add("active");
}

function getPlanetAtPosition(x, y) {
    if(selectedPlanet || focusProgress > 0) {
        return null;
    }

    for (const planet of planets) {

        const dx = x - planet.screenX;
        const dy = y - planet.screenY;

        const distance = Math.sqrt(dx * dx + dy * dy);

        if(distance <= planet.screenRadius) {
            return planet;
        }
    }
    return null;
}

planetCanvas.addEventListener("mousemove", function(event) {

    const planet = getPlanetAtPosition(
        event.clientX,
        event.clientY
    );

    if(planet) {
        planetCanvas.style.cursor = "pointer";
    } else {
        planetCanvas.style.cursor = "default";
    }
});

planetCanvas.addEventListener("mouseleave", function() {
    planetCanvas.style.cursor = "default";
});

planetCanvas.addEventListener("click", function(event) {
    const planet = getPlanetAtPosition(
        event.clientX,
        event.clientY
    );

    if(planet) {
        showPlanetInfo(planet);
    }
});

document.getElementById("close-info").addEventListener("click", function() {

    infoPanel.classList.remove("active");

    selectedPlanet = null;
    focusedPlanet = null;
    focusProgress = 0;

});

let focusedPlanet = null;

function renderScene(time, projection, width, height) {
    const deltaTime = previousTime === null 
    ? 0 : Math.min(time - previousTime, 50);

    previousTime = time;

    if(selectedPlanet) {
        focusedPlanet = selectedPlanet;
        focusProgress = Math.min(1, focusProgress + deltaTime / 700);
    } else {
        focusProgress = Math.max(0, focusProgress - deltaTime / 700);
    }

    const t = focusProgress * focusProgress * (3 - 2 * focusProgress);

    for (const planet of planets) {
        if(focusedPlanet && focusProgress > 0) {
            planet.label.style.display = "none";

            if(planet!== focusedPlanet) {
                continue;
            }

            const targetZ = -20;
            const targetX = -0.5 * Math.abs(targetZ) / projection[0];
            const targetRadius =
    (planet.name === "Saturn" ? 0.40 : 0.65)
    * Math.abs(targetZ) / projection[5];

            const focused = {
                ...planet,

                position: [
                    lerp(planet.position[0], targetX, t),
                    lerp(planet.position[1], 0, t),
                    lerp(planet.position[2], targetZ, t)
                ],
                radius: lerp(
                    planet.radius,
                    targetRadius,
                    t
                )
            };

            drawPlanet(focused, time);

            if(planet.name == "Saturn") {
                drawRing(focused);
            }     
        } else {
            planet.label.style.display = "block";

            drawPlanet(planet, time);
        }
    }

    if (focusProgress == 0) {
        focusedPlanet = null;

        const saturn = planets.find(
            planet => planet.name === "Saturn"
        );

        if(saturn) {
            drawRing(saturn);
        }
    }
}

function renderPlanet(time) {
    const width = window.innerWidth;
    const height = window.innerHeight;

    if(
        planetCanvas.width !== width ||
        planetCanvas.height !== height
    ) {
        planetCanvas.width = width;
        planetCanvas.height = height;
    }

    planetGL.viewport(0, 0, width, height);

    planetGL.clear(
        planetGL.COLOR_BUFFER_BIT |
        planetGL.DEPTH_BUFFER_BIT
    );

    const aspect = width/height;

    const baseFov = Math.PI / 9;
    const baseAspect = 2.2;

    const fovy = 2 * Math.atan(
        Math.tan(baseFov / 2) * 
        Math.max (1, baseAspect / aspect)
    );

    const projection = perspective(
        fovy,
        aspect,
        0.1,
        100
    );

    planetGL.uniformMatrix4fv(
        projectionMatrixLocation,
        false,
        projection
    );

    renderScene(time, projection, width, height);

    updatePlanetLabels (
    projection,
    width,
    height
);

updatePlanetScreenPositions(
    projection,
    width,
    height
);
    requestAnimationFrame(renderPlanet);
}
    requestAnimationFrame(renderPlanet);
