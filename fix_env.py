import re

with open('src/game/GameEngine.ts', 'r') as f:
    content = f.read()

# Add a starfield for orion_ring
starfield_code = r"""      this.scene.add(planet);

      // Starfield Background
      const starGeo = new THREE.BufferGeometry();
      const starCount = 5000;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        starPos[i*3] = (Math.random() - 0.5) * 4000;
        starPos[i*3+1] = (Math.random() - 0.5) * 4000;
        starPos[i*3+2] = (Math.random() - 0.5) * 4000;
      }
      starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
      const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.0, transparent: true, opacity: 0.8 });
      const starField = new THREE.Points(starGeo, starMat);
      this.scene.add(starField);"""

content = content.replace("this.scene.add(planet);", starfield_code)

# Add embers for magma canyon
ember_code = r"""        const veinMesh = new THREE.Mesh(veinGeo, magmaVeinMat);
        veinMesh.position.y = h * 0.5;
        spireGroup.add(rockMesh, veinMesh);
        spireGroup.position.set(posX, 0, posZ);
        this.scene.add(spireGroup);
      }

      // Floating Magma Embers
      const emberCount = 3000;
      const emberGeo = new THREE.BufferGeometry();
      const emberPos = new Float32Array(emberCount * 3);
      for(let i=0; i<emberCount; i++){
        emberPos[i*3] = (Math.random() - 0.5) * 3000;
        emberPos[i*3+1] = Math.random() * 500;
        emberPos[i*3+2] = (Math.random() - 0.5) * 3000;
      }
      emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
      const emberMat = new THREE.PointsMaterial({
        color: 0xff5500,
        size: 3.5,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.emberParticleSystem = new THREE.Points(emberGeo, emberMat);
      this.scene.add(this.emberParticleSystem);"""

content = content.replace("this.scene.add(spireGroup);\n      }", ember_code)

# Ensure emberParticleSystem is declared in the class
if "private emberParticleSystem" not in content:
    content = content.replace("private solarParticleSystem!: THREE.Points;", "private solarParticleSystem!: THREE.Points;\n  private emberParticleSystem!: THREE.Points;")

with open('src/game/GameEngine.ts', 'w') as f:
    f.write(content)
