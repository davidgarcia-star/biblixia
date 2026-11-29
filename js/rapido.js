// Más rápido en celulares: el mundo tiene más de 12 000 piezas, casi todas quietas (casas, árboles,
// postes…) y la mayoría ocultas por estar lejos. three.js recalculaba la posición de TODAS en cada cuadro.
// Ahora:
//  1) solo se recalcula la pieza que de verdad se movió, giró, cambió de tamaño o de padre;
//  2) lo que está oculto (lejos) no se recorre por dentro mientras siga oculto y quieto; al volver
//     a verse se pone al día en ese mismo cuadro.
// Lo que se mueve se sigue viendo igual que antes.
import * as THREE from 'three';

const P = THREE.Object3D.prototype;
if (!P.__rapido) {
  P.__rapido = true;
  P.updateMatrixWorld = function (force) {
    if (this.matrixAutoUpdate) {
      const p = this.position, q = this.quaternion, s = this.scale;
      let c = this._mc;
      if (c === undefined) { c = this._mc = new Float64Array(10); c[0] = NaN; }
      if (c[0] !== p.x || c[1] !== p.y || c[2] !== p.z || c[3] !== q._x || c[4] !== q._y || c[5] !== q._z || c[6] !== q._w ||
          c[7] !== s.x || c[8] !== s.y || c[9] !== s.z || this._mp !== this.parent || this.pivot != null) {
        c[0] = p.x; c[1] = p.y; c[2] = p.z; c[3] = q._x; c[4] = q._y; c[5] = q._z; c[6] = q._w; c[7] = s.x; c[8] = s.y; c[9] = s.z;
        this._mp = this.parent;
        this.updateMatrix();
      }
    }
    let changed = false;
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.matrixWorldAutoUpdate === true) {
        if (this.parent === null) this.matrixWorld.copy(this.matrix);
        else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      }
      this.matrixWorldNeedsUpdate = false;
      changed = true;
    }
    // Oculto y sin cambios de arriba: no recorrer por dentro (si esta pieza cambió, se recuerda para después)
    if (this.visible === false && force !== true && this._mw === true) { if (changed) this._st = true; return; }
    if (this._st === true) { this._st = false; changed = true; }
    this._mw = true;
    const ch = this.children;
    for (let i = 0, l = ch.length; i < l; i++) ch[i].updateMatrixWorld(changed);
  };
  // Si se agrega una pieza dentro de algo oculto, ese grupo se vuelve a recorrer completo una vez
  // (así la pieza nueva queda en su lugar aunque todavía no se vea)
  const add0 = P.add;
  P.add = function () {
    const r = add0.apply(this, arguments);
    for (let o = this; o !== null && o._mw === true; o = o.parent) o._mw = false;
    return r;
  };
}
