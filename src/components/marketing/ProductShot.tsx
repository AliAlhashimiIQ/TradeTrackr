import React from 'react';
import Image from 'next/image';

interface Size {
  width: number;
  height: number;
}

interface ProductShotProps {
  /** File name in public/product, without the theme. */
  name: string;
  alt: string;
  size: Size;
  /** Size of the separate narrow capture ("name-phone"), so small screens get readable text. */
  phoneSize?: Size;
  /** Rendered width, for the image optimiser. */
  sizes?: string;
  className?: string;
}

/**
 * A real screen from the app, in the visitor's theme. Hidden versions are lazy, so the
 * browser only downloads the one that is shown.
 */
export default function ProductShot({ name, alt, size, phoneSize, sizes = '(min-width: 1024px) 860px, 100vw', className = '' }: ProductShotProps) {
  const image = (file: string, { width, height }: Size, show: string, displaySizes: string) => (
    <Image src={`/product/${file}.webp`} alt={alt} width={width} height={height} sizes={displaySizes} loading="lazy" className={`${show} h-auto w-full ${className}`} />
  );

  return (
    <>
      {image(`${name}-light`, size, phoneSize ? 'hidden sm:block sm:dark:hidden' : 'dark:hidden', sizes)}
      {image(`${name}-dark`, size, phoneSize ? 'hidden sm:dark:block' : 'hidden dark:block', sizes)}
      {phoneSize && image(`${name}-phone-light`, phoneSize, 'sm:hidden dark:hidden', '100vw')}
      {phoneSize && image(`${name}-phone-dark`, phoneSize, 'hidden dark:block sm:dark:hidden', '100vw')}
    </>
  );
}
