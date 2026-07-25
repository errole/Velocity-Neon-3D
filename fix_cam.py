import re

with open('src/game/GameEngine.ts', 'r') as f:
    content = f.read()

old_str = r"""    // Smooth camera lag behind player
    const camOffset = tangent.clone().multiplyScalar(-22).add(new THREE.Vector3(0, 7, 0)).add(side.clone().multiplyScalar(this.playerLateralOffset * 0.3));
    const targetCamPos = point.clone().add(camOffset);

    this.camera.position.lerp(targetCamPos, 0.15);
    const lookTarget = point.clone().add(side.clone().multiplyScalar(this.playerLateralOffset * 0.8)).add(new THREE.Vector3(0, 2, 0));
    this.camera.lookAt(lookTarget);"""

new_str = r"""    // Smooth camera lag behind player
    const camOffset = tangent.clone().multiplyScalar(-22).add(normal.clone().multiplyScalar(7)).add(side.clone().multiplyScalar(this.playerLateralOffset * 0.3));
    const targetCamPos = point.clone().add(camOffset);

    this.camera.position.lerp(targetCamPos, 0.15);
    const lookTarget = point.clone().add(side.clone().multiplyScalar(this.playerLateralOffset * 0.8)).add(normal.clone().multiplyScalar(2));
    this.camera.up.lerp(normal, 0.15);
    this.camera.lookAt(lookTarget);"""

content = content.replace(old_str, new_str)

with open('src/game/GameEngine.ts', 'w') as f:
    f.write(content)
