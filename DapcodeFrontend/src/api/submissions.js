import api from './client';

export const submitCode = async ({ problemSlug, languageId, sourceCode }) => {
  return await api.post('/submissions', {
    problemSlug,
    languageId,
    sourceCode,
  });
};

export const runCode = async ({ problemSlug, languageId, sourceCode }) => {
  return await api.post('/submissions/run', {
    problemSlug,
    languageId,
    sourceCode,
  });
};

export const getSubmissionById = async (id) => {
  return await api.get(`/submissions/${id}`);
};

export const getSolvedSlugs = async () => {
  return await api.get('/submissions/solved-slugs');
};

export const getSubmissionHistory = async (problemSlug) => {
  return await api.get('/submissions/history', {
    params: problemSlug ? { problemSlug } : undefined,
  });
};

export const subscribeSubmissionStream = (submissionId, { onInit, onProgress, onComplete, onError }) => {
  const token = localStorage.getItem('dapcode_token');
  const url = token
    ? `/api/v1/submissions/${submissionId}/stream?token=${encodeURIComponent(token)}`
    : `/api/v1/submissions/${submissionId}/stream`;

  const eventSource = new EventSource(url);

  eventSource.addEventListener('INIT', (event) => {
    if (onInit) onInit(event.data);
  });

  eventSource.addEventListener('TEST_PROGRESS', (event) => {
    try {
      const data = JSON.parse(event.data);
      if (onProgress) onProgress(data);
    } catch {
      if (onProgress) onProgress(event.data);
    }
  });

  eventSource.addEventListener('SUBMISSION_COMPLETE', (event) => {
    try {
      const data = JSON.parse(event.data);
      if (onComplete) onComplete(data);
    } catch {
      if (onComplete) onComplete(event.data);
    }
    eventSource.close();
  });

  eventSource.addEventListener('ERROR', (event) => {
    if (onError) onError(event.data);
    eventSource.close();
  });

  eventSource.onerror = (err) => {
    if (onError) onError(err);
    eventSource.close();
  };

  return () => {
    eventSource.close();
  };
};
