/**
 * Unified Color System for Trading Journal Application
 * This provides consistent colors across all components
 */

export const COLORS = {
  // Primary brand colors
  primary: '#0070db', // Blue
  primaryHover: '#0070db',
  primaryLight: '#59a7fa',
  primaryDark: '#1d4ed8',
  
  // State colors
  success: '#15b472', // Green
  successHover: '#059669',
  successLight: '#41ce8a',
  
  danger: '#eb4750', // Red
  dangerHover: '#dc2626',
  dangerLight: '#f77172',
  
  // Colorblind alternative brand/state colors
  colorblind: {
    success: '#0070db', // Blue
    successHover: '#0070db',
    successLight: '#59a7fa',
    danger: '#f97316', // Orange
    dangerHover: '#ea580c',
    dangerLight: '#fb923c',
  },
  
  warning: '#f59e0b', // Amber
  warningHover: '#d97706',
  warningLight: '#fbbf24',
  
  info: '#1489ef', // Indigo
  infoHover: '#0070db',
  infoLight: '#59a7fa',
  
  // Background colors
  background: {
    page: '#0a0a10', // Very dark background for pages
    dark: '#131825', // Dark background for panels
    medium: '#151823', // Medium background for cards
    light: '#1a1f2c', // Light background for inputs
    lighter: '#252a38', // Lighter background for hover states
  },
  
  // Text colors
  text: {
    primary: '#ffffff', // White for primary text
    secondary: '#9aa0aa', // Gray-400 for secondary text
    tertiary: '#6d747e', // Gray-500 for less important text
    disabled: '#4f565f', // Gray-600 for disabled text
  },
  
  // Border colors
  border: {
    primary: '#1c2033', // Primary border color
    light: '#2d3348', // Lighter border for inputs
    focus: '#0070db', // Focus border color (matches primary)
  },
  
  // Chart colors
  chart: {
    positive: '#15b472', // Green for profits
    negative: '#eb4750', // Red for losses
    neutral: '#6d747e', // Gray for neutral values
    grid: '#212946', // Grid lines
    long: '#0070db', // Blue for long positions
    short: '#eb4750', // Red for short positions
    
    // Gradient opacity settings
    gradientOpacity: {
      low: 0.1,
      medium: 0.5,
      high: 0.8,
    }
  },
  
  // Specific component colors
  tooltip: {
    background: '#1f2937',
    border: '#3a4049',
  }
};

// Common opacity values
export const OPACITY = {
  hover: 0.8,
  active: 1,
  disabled: 0.5,
  overlay: 0.5,
};

// Common transition settings
export const TRANSITIONS = {
  fast: 'transition-all duration-150',
  medium: 'transition-all duration-300',
  slow: 'transition-all duration-500',
};

// Export the default color system
export default COLORS; 
