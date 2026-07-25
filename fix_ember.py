import re

with open('src/game/GameEngine.ts', 'r') as f:
    content = f.read()

ember_anim_code = r"""
    if (this.emberParticleSystem && this.trackId === "magma_canyon") {
      const posAttr = this.emberParticleSystem.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let py = posAttr.getY(i);
        py += delta * 15.0; // float up
        if (py > 500) {
          py = -100;
        }
        posAttr.setY(i, py);
      }
      posAttr.needsUpdate = true;
    }
"""

# Let's find a place to put it in updateWeather or render loop.
content = content.replace("    this.updateWeather(delta);", "    this.updateWeather(delta);\n" + ember_anim_code)

with open('src/game/GameEngine.ts', 'w') as f:
    f.write(content)
