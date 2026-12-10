shader_type canvas_item;

// Minimal hue-rotate recolor filter, used by AvatarRig for the hair-color
// slider (see scripts/data/avatar_data.gd / scripts/ui/components/avatar_rig.gd
// and the original js/avatar-data.js hairSpectrumFilter/recolorFilter CSS
// filter chains it replaces). Rotates the sprite's hue by `hue_degrees`
// while preserving the original alpha exactly. When hue_degrees == 0.0 the
// texture passes through completely unchanged (matches "null hair_color
// means the art's original baked-in color").
uniform float hue_degrees = 0.0;

vec3 rgb_to_hsv(vec3 c) {
	vec4 k = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
	vec4 p = mix(vec4(c.bg, k.wz), vec4(c.gb, k.xy), step(c.b, c.g));
	vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
	float d = q.x - min(q.w, q.y);
	float e = 1.0e-10;
	return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

vec3 hsv_to_rgb(vec3 c) {
	vec4 k = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
	vec3 p = abs(fract(c.xxx + k.xyz) * 6.0 - k.www);
	return c.z * mix(k.xxx, clamp(p - k.xxx, 0.0, 1.0), c.y);
}

void fragment() {
	vec4 tex_color = texture(TEXTURE, UV);
	if (hue_degrees != 0.0) {
		vec3 hsv = rgb_to_hsv(tex_color.rgb);
		hsv.x = fract(hsv.x + hue_degrees / 360.0);
		tex_color.rgb = hsv_to_rgb(hsv);
	}
	COLOR = vec4(tex_color.rgb, tex_color.a);
}
