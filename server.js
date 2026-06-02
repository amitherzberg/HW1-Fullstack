const net = require('net');
const fs = require('fs');
const path = require('path');

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon'
};

const COLORS = {
    green: '\x1b[32m',
    cyan: '\x1b[36m',
    red: '\x1b[31m',
    purple: '\x1b[35m',
    yellow: '\x1b[33m',
    reset: '\x1b[0m'
};

class TinyExpress {
    constructor() {
        this.server = net.createServer(this._handleConnection.bind(this));
        this.routes = []; 
    }

    useStatic(dirPath) {
        this.staticDir = path.resolve(dirPath); 
        return this;
    }

    get(path, handler) {
        this.routes.push({ method: 'GET', path, handler });
        return this; 
    }

    post(path, handler) {
        this.routes.push({ method: 'POST', path, handler });
        return this;
    }

    _logRequest(method, reqPath, statusCode) {
        let methodColor = COLORS.cyan; 
        if (method === 'GET') methodColor = COLORS.cyan;
        if (method === 'POST') methodColor = COLORS.purple;

        let statusColor = COLORS.green;
        if (statusCode >= 400) statusColor = COLORS.red;
        else if (statusCode >= 300) statusColor = COLORS.yellow;

        const time = new Date().toLocaleTimeString();
        console.log(`[${time}] ${methodColor}[${method}]${COLORS.reset} ${reqPath} -> ${statusColor}${statusCode}${COLORS.reset}`);
    }

    _createResponse(req, socket) {
        const appInstance = this; 

        return {
            _statusCode: 200,
            _statusText: 'OK',
            _headers: {},

            status(code) {
                this._statusCode = code;
                const statusTexts = {
                    200: 'OK', 201: 'Created', 400: 'Bad Request', 
                    403: 'Forbidden', 404: 'Not Found', 500: 'Internal Server Error'
                };
                this._statusText = statusTexts[code] || 'Unknown';
                return this; 
            },

            json(data) {
                const bodyStr = JSON.stringify(data);
                this._headers['content-type'] = 'application/json';
                this._headers['content-length'] = Buffer.byteLength(bodyStr);

                let responseText = `HTTP/1.1 ${this._statusCode} ${this._statusText}\r\n`;
                for (const [key, val] of Object.entries(this._headers)) {
                    responseText += `${key}: ${val}\r\n`;
                }
                responseText += '\r\n' + bodyStr;

                // הפעלת הלוגר רגע לפני סגירת החיבור
                appInstance._logRequest(req.method, req.path, this._statusCode);
                socket.end(responseText);
            }
        };
    }

    _parseRequest(rawData) {
        const [headerSection, bodySection] = rawData.split('\r\n\r\n');
        const headerLines = headerSection.split('\r\n');
        const [method, fullPath, version] = headerLines[0].split(' ');
        const [pathStr, queryString] = fullPath.split('?');
        
        const query = {};
        if (queryString) {
            queryString.split('&').forEach(param => {
                const [key, value] = param.split('=');
                if (key) {
                    query[key] = decodeURIComponent(value || '');
                }
            });
        }
        
        const headers = {};
        for (let i = 1; i < headerLines.length; i++) {
            const line = headerLines[i];
            if (!line) continue; 
            
            const colonIndex = line.indexOf(':');
            if (colonIndex !== -1) {
                const key = line.substring(0, colonIndex).trim().toLowerCase();
                const value = line.substring(colonIndex + 1).trim();
                headers[key] = value;
            }
        }
        
        let body = bodySection || '';
        if (headers['content-type'] === 'application/json' && body) {
            try {
                body = JSON.parse(body);
            } catch (e) {
                console.error("Failed to parse JSON body:", e.message);
            }
        }
        return { method, path: pathStr, query, headers, body };
    }

    _serveStatic(req, res, socket) {
        const requestedFilePath = path.join(this.staticDir, req.path);
        const resolvedPath = path.resolve(requestedFilePath);

        if (!resolvedPath.startsWith(this.staticDir)) {
            return res.status(403).json({ error: 'Access Denied: Cannot traverse directories' });
        }

        if (!fs.existsSync(resolvedPath)) {
            return res.status(404).json({ error: 'File Not Found' });
        }

        try {
            const ext = path.extname(resolvedPath).toLowerCase();
            const mimeType = MIME_TYPES[ext] || 'application/octet-stream'; 
            const fileContent = fs.readFileSync(resolvedPath);
            const headers = {
                'Content-Type': mimeType,
                'Content-Length': fileContent.length 
            };

            let responseHeader = `HTTP/1.1 200 OK\r\n`;
            for (const [key, val] of Object.entries(headers)) {
                responseHeader += `${key}: ${val}\r\n`;
            }
            responseHeader += '\r\n'; 

            socket.write(responseHeader);
            socket.write(fileContent);
            socket.end();

            this._logRequest(req.method, req.path, 200);

        } catch (error) {
            res.status(500).json({ error: 'Internal Server Error' });
        }
    }

    _handleConnection(socket) {
        socket.on('data', (rawData) => {
            const req = this._parseRequest(rawData.toString());
            const res = this._createResponse(req, socket); 
            const matchedRoute = this.routes.find(route => 
                route.method === req.method && route.path === req.path
            );

            if (matchedRoute) {
                matchedRoute.handler(req, res);
            } else if (this.staticDir && req.method === 'GET') {
                this._serveStatic(req, res, socket);
            } else {
                res.status(404).json({ error: `Cannot ${req.method} ${req.path}` });
            }   
        });

        socket.on('error', (err) => {
            if (err.code !== 'ECONNRESET') {
                console.error('Socket error:', err.message);
            }
        });
    }

    listen(port, callback) {
        this.server.listen(port, callback);
    }
}

const app = new TinyExpress();

app.useStatic('./public'); 

app.get('/api/hello', (req, res) => {
    res.json({ status: "success", data: "Hello World" });
});

app.post('/api/users', (req, res) => {
    const newUser = req.body; 
    res.status(201).json({ created: true, user: newUser });
});

app.listen(3000, () => {
    console.log('✨ Vibe Server is running beautifully on http://localhost:3000');
});

module.exports = TinyExpress;