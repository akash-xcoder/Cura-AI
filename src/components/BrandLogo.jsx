// The Cura AI logo. The image has a white background; multiply blending lets it sit cleanly on light surfaces.
export default function BrandLogo({ size = 28, className = '' }) {
  return (
    <img
      src="/brand/cura-logo-192.png"
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable="false"
      className={`brand-logo ${className}`}
      style={{ width: size, height: size, objectFit: 'contain', mixBlendMode: 'multiply', display: 'block' }}
    />
  );
}
