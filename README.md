# TinyExpress - Custom HTTP Server

A lightweight, from-scratch HTTP server framework built in Node.js, designed to mimic the core functionality of Express.js using raw TCP sockets (`net` module).

## API Design Choices
The architecture of this server is built around three main pillars to ensure modularity and ease of use for developers:
1. **Request Parsing (`_parseRequest`)**: Incoming raw HTTP string data is manually parsed into a structured `req` object containing `method`, `path`, `query` parameters, `headers`, and a parsed JSON `body`.
2. **Response Builder (`_createResponse`)**: To abstract away the raw socket handling, the server generates a stateful `res` object per connection. It exposes developer-friendly methods like `res.status()` (which supports chaining) and `res.json()` to automatically handle headers like `Content-Length` and `Content-Type`.
3. **Routing Mechanism**: Routes are stored in a simple array. On incoming requests, the server dynamically finds a match based on the HTTP method and path, executing the registered callback handler. Fallbacks are included for static files and standard `404 Not Found` errors.

## Example Usage (Required Features)

### 1. API Routing (GET / POST)
The server supports standard API route definitions:
\`\`\`javascript
const TinyExpress = require('./TinyExpress');
const app = new TinyExpress();

// GET request
app.get('/api/hello', (req, res) => {
    res.json({ status: "success", data: "Hello World" });
});

// POST request with body parsing
app.post('/api/users', (req, res) => {
    const newUser = req.body; 
    res.status(201).json({ created: true, user: newUser });
});
\`\`\`

### 2. Static File Serving
The server securely serves static files (HTML, CSS, JS, Images) from a designated directory, protecting against directory traversal attacks:
\`\`\`javascript
// Expose the 'public' folder
app.useStatic('./public'); 
// Files inside './public' are now accessible via the browser (e.g., http://localhost:3000/index.html)
\`\`\`

## Creative / Unique Feature: Colored Terminal Logger
Beyond the basic requirements, this server includes an integrated **Visual Request Logger**. 
Every time a request finishes processing (whether it's an API call, a static file, or an error), the server logs the transaction to the terminal using ANSI escape codes. 
* It displays the precise time of the request.
* Methods are color-coded (e.g., GET is Cyan, POST is Purple).
* Status codes are color-coded based on success/failure (e.g., 200 OK is Green, 404/500 errors are Red).
This provides a modern, "Vibe Coder" developer experience directly in the terminal, making debugging intuitive and visually pleasing.

## How to Run
1. Clone the repository.
2. Ensure you have the `public` folder with an `index.html` file inside.
3. Run the server using: `node server.js`
4. Access `http://localhost:3000/api/hello` or `http://localhost:3000/index.html` in your browser.