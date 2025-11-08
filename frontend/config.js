// Configuration file for API keys and environment variables
// In a real production environment, this would be handled server-side

// Function to load environment variables from .env file
async function loadEnvVariables() {
    try {
        const response = await fetch('.env');
        const text = await response.text();
        const env = {};
        
        text.split('\n').forEach(line => {
            line = line.trim();
            if (line && !line.startsWith('#')) {
                const [key, ...valueParts] = line.split('=');
                if (key && valueParts.length > 0) {
                    env[key.trim()] = valueParts.join('=').trim();
                }
            }
        });
        
        return env;
    } catch (error) {
        console.error('Could not load .env file:', error);
        // Fallback - in production, this should come from server
        return {
            GEMINI_API_KEY: 'your-api-key-here' // This will need to be set manually if .env loading fails
        };
    }
}

// Export for use in other files
window.loadEnvVariables = loadEnvVariables;
