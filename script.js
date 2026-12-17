(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.querySelector('#world');
  const gl = canvas?.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });

  if (gl) {
    const vertexSource = `
      attribute vec2 position;
      void main() { gl_Position = vec4(position, 0.0, 1.0); }
    `;
    const fragmentSource = `
      precision mediump float;
      uniform vec2 resolution;
      uniform float time;
      uniform vec2 pointer;
      float hash(vec3 p) {
        p = fract(p * 0.3183099 + vec3(.1, .2, .3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      void main() {
        vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / min(resolution.x, resolution.y);
        vec2 p = uv + pointer * 0.025;
        float shade = (1.0 - smoothstep(0.0, 1.35, length(p - vec2(.34, .02)))) * .045;
        vec3 color = vec3(.018, .022, .028) + vec3(.27, .09, .045) * shade;
        float stars = 0.0;
        for (float layer = 0.0; layer < 3.0; layer++) {
          float depth = layer + 1.0;
          vec3 q = vec3(p * (9.0 + layer * 7.0), time * (.025 + layer * .009));
          q.xy += pointer * depth * .045;
          vec3 cell = floor(q);
          vec3 local = fract(q) - .5;
          float rnd = hash(cell);
          float radius = .013 + rnd * .018;
          float dotLight = 1.0 - smoothstep(radius * .16, radius, length(local.xy));
          float twinkle = .55 + .45 * sin(time * (1.0 + rnd * 2.0) + rnd * 60.0);
          stars += dotLight * step(.91, rnd) * twinkle / depth;
        }
        float arc = abs(length(p - vec2(.31, -.08)) - (.61 + .025 * sin(atan(p.y, p.x) * 3.0 + time * .12)));
        float ring = (1.0 - smoothstep(.001, .0035, arc)) * smoothstep(-.5, .1, p.y) * .06;
        color += vec3(1.0, .37, .16) * (ring + shade * .23);
        color += vec3(.68, .75, .82) * stars * .48;
        gl_FragColor = vec4(color, .56);
      }
    `;
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { gl.deleteShader(shader); return null; }
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
    if (vertex && fragment) {
      const program = gl.createProgram();
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.useProgram(program);
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
        const position = gl.getAttribLocation(program, 'position');
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
        const resolution = gl.getUniformLocation(program, 'resolution');
        const time = gl.getUniformLocation(program, 'time');
        const pointer = gl.getUniformLocation(program, 'pointer');
        const mouse = { x: 0, y: 0 };
        let start = performance.now();
        const resize = () => {
          const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
          canvas.width = Math.floor(innerWidth * ratio);
          canvas.height = Math.floor(innerHeight * ratio);
          gl.viewport(0, 0, canvas.width, canvas.height);
        };
        window.addEventListener('resize', resize, { passive: true });
        window.addEventListener('pointermove', (event) => {
          mouse.x = event.clientX / innerWidth * 2 - 1;
          mouse.y = 1 - event.clientY / innerHeight * 2;
        }, { passive: true });
        resize();
        const draw = (now) => {
          gl.uniform2f(resolution, canvas.width, canvas.height);
          gl.uniform1f(time, reduceMotion ? 0 : (now - start) * .001);
          gl.uniform2f(pointer, mouse.x, mouse.y);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
          if (!reduceMotion) requestAnimationFrame(draw);
        };
        draw(start);
      }
    }
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((element) => observer.observe(element));

  const glow = document.querySelector('.cursor-glow');
  if (glow && !reduceMotion) {
    window.addEventListener('pointermove', (event) => {
      glow.style.transform = `translate(${event.clientX - 170}px, ${event.clientY - 170}px)`;
    }, { passive: true });
  }

  if (!reduceMotion && matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.tilt-card').forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - .5;
        const y = (event.clientY - rect.top) / rect.height - .5;
        card.style.transform = `perspective(900px) rotateY(${x * 3.5}deg) rotateX(${-y * 3.5}deg) translateY(-2px)`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
    const stage = document.querySelector('#orbit-stage');
    stage?.parentElement?.addEventListener('pointermove', (event) => {
      const rect = stage.parentElement.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      stage.style.transform = `rotateY(${x * 11}deg) rotateX(${-y * 9}deg)`;
    });
    stage?.parentElement?.addEventListener('pointerleave', () => { stage.style.transform = ''; });
  }

  const menuToggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.nav');
  menuToggle?.addEventListener('click', () => {
    const open = menuToggle.getAttribute('aria-expanded') !== 'true';
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    nav?.classList.toggle('is-open', open);
  });
  nav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
    nav.classList.remove('is-open');
    menuToggle?.setAttribute('aria-expanded', 'false');
    menuToggle?.setAttribute('aria-label', 'Open navigation');
  }));
})();
