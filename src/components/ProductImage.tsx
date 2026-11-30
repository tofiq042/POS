import React, { useState } from 'react';
import {
  Coffee,
  Utensils,
  Pizza,
  Sandwich,
  Wine,
  Sparkles,
  Flame,
  Image as ImageIcon,
} from 'lucide-react';
import { getOptimizedImageUrl } from '../services/cloudinaryService';

interface ProductImageProps {
  src?: string;
  alt: string;
  category?: string;
  variant?: 'pos' | 'qr_menu' | 'preview' | 'thumbnail';
  className?: string;
  containerClassName?: string;
  showCategoryIcon?: boolean;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  category = '',
  variant = 'pos',
  className = 'w-full h-full object-cover',
  containerClassName = '',
  showCategoryIcon = true,
}) => {
  const [hasError, setHasError] = useState<boolean>(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  const optimizedSrc = src && !hasError
    ? getOptimizedImageUrl(src, variant === 'thumbnail' ? 'pos' : variant)
    : null;

  // Helper to choose a contextual neutral vector icon for the placeholder
  const renderPlaceholderIcon = () => {
    const cat = category.toLowerCase();
    if (cat.includes('coffee') || cat.includes('tea') || cat.includes('beverage')) {
      return <Coffee className="w-6 h-6 text-slate-400" strokeWidth={1.5} />;
    }
    if (cat.includes('pizza')) {
      return <Pizza className="w-6 h-6 text-slate-400" strokeWidth={1.5} />;
    }
    if (cat.includes('sandwich') || cat.includes('bread') || cat.includes('burger')) {
      return <Sandwich className="w-6 h-6 text-slate-400" strokeWidth={1.5} />;
    }
    if (cat.includes('mojito') || cat.includes('shake') || cat.includes('juice')) {
      return <Wine className="w-6 h-6 text-slate-400" strokeWidth={1.5} />;
    }
    if (cat.includes('maggie') || cat.includes('combo') || cat.includes('special')) {
      return <Flame className="w-6 h-6 text-slate-400" strokeWidth={1.5} />;
    }
    return <Utensils className="w-6 h-6 text-slate-400" strokeWidth={1.5} />;
  };

  if (!optimizedSrc || hasError) {
    return (
      <div
        className={`w-full h-full bg-slate-100 dark:bg-slate-800 flex flex-col items-center justify-center p-2 text-center select-none ${containerClassName}`}
        title={`${alt} (No Image)`}
      >
        <div className="w-10 h-10 rounded-xl bg-slate-200/80 dark:bg-slate-700/80 flex items-center justify-center mb-1 text-slate-400 shadow-2xs">
          {showCategoryIcon ? renderPlaceholderIcon() : <ImageIcon className="w-5 h-5 text-slate-400" />}
        </div>
        <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 font-sans leading-tight">
          No Image
        </span>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden bg-slate-100 dark:bg-slate-800 ${containerClassName}`}>
      {!isLoaded && (
        <div className="absolute inset-0 bg-slate-200/60 dark:bg-slate-700/60 animate-pulse flex items-center justify-center">
          <ImageIcon className="w-5 h-5 text-slate-400/50" />
        </div>
      )}
      <img
        src={optimizedSrc}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setIsLoaded(true)}
        onError={() => setHasError(true)}
        className={`${className} transition-opacity duration-300 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
