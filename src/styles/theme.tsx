/**
 * Modern color theme for the trading application
 * This theme uses a sophisticated slate color palette with indigo accents
 */

export const theme = {
  colors: {
    // Base colors
    background: {
      primary: '#0f172a', // Main background
      secondary: '#1e293b', // Card backgrounds
      tertiary: '#3a4049', // Darker elements
    },
    text: {
      primary: '#f1f5f9', // Main text
      secondary: '#9aa0aa', // Secondary text
      muted: '#6d747e', // Muted text 
    },
    border: {
      primary: '#3a4049',
      secondary: '#1e293b', 
      light: 'rgba(148, 163, 184, 0.1)', // Subtle borders
    },
    
    // Primary brand colors
    brand: {
      primary: '#1489ef', // Indigo
      secondary: '#0ea5e9', // Light blue
      accent: '#0d9488', // Purple
    },
    
    // Status colors
    status: {
      success: '#15b472', // Green
      warning: '#f59e0b', // Amber
      danger: '#eb4750', // Red
      info: '#0ea5e9', // Blue
    },
    
    // Trading specific colors
    trading: {
      profit: '#15b472', // Green
      loss: '#eb4750', // Red
      long: '#59a7fa', // Light indigo
      short: '#fb7185', // Pink
    },
    
    // Gradients
    gradients: {
      primary: 'linear-gradient(to right, #1489ef, #0ea5e9)',
      card: 'linear-gradient(to bottom, #1e293b, #0f172a)',
      button: 'linear-gradient(to right, #0070db, #0070db)',
      profit: 'linear-gradient(to right, #059669, #15b472)',
      loss: 'linear-gradient(to right, #dc2626, #eb4750)',
    }
  },
  
  // Border radius values
  borderRadius: {
    sm: '0.25rem',
    md: '0.5rem',
    lg: '0.75rem',
    xl: '1rem',
    full: '9999px',
  },
  
  // Shadow styles
  shadows: {
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
    inner: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)',
  },
  
  // Transition speeds
  transitions: {
    fast: '150ms',
    normal: '300ms',
    slow: '500ms',
  }
} 
