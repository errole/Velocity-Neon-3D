import re

with open('src/game/GameEngine.ts', 'r') as f:
    content = f.read()

# Pattern for just side
pattern2 = re.compile(r"const tangent = this\.trackCurve\.getTangentAt\((.*?)\)\.normalize\(\);\s*const up = new THREE\.Vector3\(0, 1, 0\);\s*const side = new THREE\.Vector3\(\)\.crossVectors\(tangent, up\)\.normalize\(\);")

content = pattern2.sub(r"const { tangent, normal, side } = this.getTrackFrame(\1);", content)

with open('src/game/GameEngine.ts', 'w') as f:
    f.write(content)

