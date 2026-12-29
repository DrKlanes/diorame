// El contorno de las imágenes que van dentro de una caja: vídeo, recientes, galería y el aro de la hoja abierta.
// marco(ancho, alto, radio) devuelve el `d` de un path, en px. Se calcula una vez por tamaño y vale de recorte y de línea.
// Esquinas con el reparto de los pictogramas; los lados ceden hacia dentro un 1,1 % del lado corto.
const ESQUINAS = [.8, 1.25, .95, 1.45], CEDE = .011;
function marco(w, h, radio) {
	const [a, b, c, d] = ESQUINAS.map(v => v * radio), m = Math.min(w, h) * CEDE, z = 1, W = w - z, H = h - z;
	const f = n => +n.toFixed(2), p = (x, y) => f(x) + ' ' + f(y);
	return `M${p(z + a, z)}Q${p(w * .55, z + m * 1.3)} ${p(W - b, z)}Q${p(W, z)} ${p(W, z + b)}Q${p(W - m * .9, h * .45)} ${p(W, H - c)}Q${p(W, H)} ${p(W - c, H)}Q${p(w * .42, H - m * 1.1)} ${p(z + d, H)}Q${p(z, H)} ${p(z, H - d)}Q${p(z + m, h * .6)} ${p(z, z + a)}Q${p(z, z)} ${p(z + a, z)}Z`;
}
export { marco };
