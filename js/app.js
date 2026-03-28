const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const processBtn = document.getElementById('processBtn');
const status = document.getElementById('status');
const fileInfo = document.getElementById('fileInfo');
const fileName = document.getElementById('fileName');

let selectedFile = null;

dropZone.addEventListener('click', () => fileInput.click());

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.3mf')) {
        handleFileSelect(file);
    } else {
        showStatus('Please select a valid .3mf file', 'error');
    }
});

fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        handleFileSelect(file);
    }
});

function handleFileSelect(file) {
    selectedFile = file;
    fileName.textContent = file.name;
    fileInfo.style.display = 'block';
    processBtn.disabled = false;
    status.className = 'status';
    status.textContent = '';
}

processBtn.addEventListener('click', async () => {
    if (!selectedFile) return;

    processBtn.disabled = true;
    showStatus('Processing file...', 'processing');

    try {
        const zip = await JSZip.loadAsync(selectedFile);
        
        const modelFiles = [];
        zip.forEach((relativePath, zipEntry) => {
            if (relativePath.includes('3D/') && relativePath.endsWith('.model')) {
                modelFiles.push({ path: relativePath, entry: zipEntry });
            }
        });

        let replacementCount = 0;
        for (const { path: filePath, entry } of modelFiles) {
            const content = await entry.async('string');
            const originalContent = content;
            const newContent = content.replace(/pid="\d+"\s+p1="\d+"/g, 'paint_fuzzy_skin="4"');
            
            if (newContent !== originalContent) {
                const matches = originalContent.match(/pid="\d+"\s+p1="\d+"/g) || [];
                replacementCount += matches.length;
                zip.file(filePath, newContent);
            }
        }

        try {
            const metadataFiles = await fetchMetadataFiles();
            for (const { path: relPath, content } of metadataFiles) {
                zip.file(relPath, content);
            }
        } catch (e) {
            console.log('No Metadata folder to add');
        }

        const processedBlob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(processedBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'processed_' + selectedFile.name;
        a.click();
        URL.revokeObjectURL(url);

        showStatus(`Success! Replaced ${replacementCount} paint attribute(s). Download started.`, 'success');
    } catch (error) {
        showStatus('Error processing file: ' + error.message, 'error');
    } finally {
        processBtn.disabled = false;
    }
});

async function fetchMetadataFiles() {
    return [];
}

function showStatus(message, type) {
    status.textContent = message;
    status.className = 'status ' + type;
}
