# Scripture Analyzer

## Overview

A full-stack web application for analyzing religious text archives. Users can upload ZIP files containing scripture texts, and the application provides comprehensive text analysis including word frequency analysis, word cloud generation, and contextual search capabilities. The system combines a React frontend with an Express backend and Python-based text processing for natural language analysis.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter for client-side navigation
- **UI Components**: Shadcn/ui component library with Radix UI primitives
- **Styling**: Tailwind CSS with CSS custom properties for theming
- **State Management**: TanStack Query for server state, React hooks for local state
- **Build Tool**: Vite with custom configuration for development and production

### Backend Architecture
- **Runtime**: Node.js with Express server
- **Language**: TypeScript with ES modules
- **File Handling**: Multer for file uploads with 50MB limit
- **Text Processing**: Python subprocess integration for NLTK-based analysis
- **Storage Strategy**: In-memory storage implementation with interface for future database integration
- **API Design**: RESTful endpoints for file upload, scripture management, and analysis

### Data Storage Solutions
- **Current Implementation**: In-memory storage using Map objects for development
- **Schema Definition**: Drizzle ORM with PostgreSQL schema definitions
- **Database Ready**: Prepared for PostgreSQL with Neon Database integration
- **File Storage**: Local filesystem for uploaded files in dedicated uploads directory

### Text Analysis Pipeline
- **Processing Engine**: Python with NLTK for natural language processing
- **Features**: Word tokenization, stopword removal, frequency analysis, word cloud generation
- **Search Capabilities**: Contextual search with highlighted results and reference tracking
- **Output Formats**: JSON data structures with base64-encoded visualizations

### External Dependencies
- **Database**: Neon Database (PostgreSQL) - configured but not yet active
- **Python Libraries**: NLTK, WordCloud, Matplotlib for text analysis and visualization
- **UI Framework**: Radix UI for accessible component primitives
- **Development Tools**: Replit-specific plugins for error handling and development banners
- **Session Management**: connect-pg-simple for PostgreSQL session storage (prepared)

The architecture supports scalable text analysis with a clear separation between web interface, API layer, and processing engine. The modular design allows for easy migration from in-memory storage to persistent database storage when needed.