/**
 * NaiveBayes Text Classifier
 * A pure JavaScript implementation of Multinomial Naive Bayes
 */

class NaiveBayes {
    constructor() {
        this.vocabulary = new Set();
        
        // Document counts
        this.docCount = {
            spam: 0,
            ham: 0
        };
        
        // Word frequency counts
        this.wordCount = {
            spam: {},
            ham: {}
        };
        
        // Total words per class
        this.totalWords = {
            spam: 0,
            ham: 0
        };
    }

    /**
     * Clean and tokenize text into words
     */
    tokenize(text) {
        if (!text) return [];
        
        // Lowercase and extract alphabetic words (length > 2)
        const rawWords = text.toLowerCase().match(/[a-z]{3,}/g) || [];
        
        // Basic English stop words to filter out noise
        const stopWords = new Set(["the", "and", "that", "this", "with", "from", "your", "for", "are", "you"]);
        
        return rawWords.filter(word => !stopWords.has(word));
    }

    /**
     * Train the model with a document
     * @param {string} text - Email body
     * @param {string} label - 'spam' or 'ham'
     */
    train(text, label) {
        if (label !== 'spam' && label !== 'ham') return;
        
        const words = this.tokenize(text);
        if (words.length === 0) return;

        this.docCount[label]++;

        words.forEach(word => {
            this.vocabulary.add(word);
            
            if (!this.wordCount[label][word]) {
                this.wordCount[label][word] = 0;
            }
            this.wordCount[label][word]++;
            this.totalWords[label]++;
        });
    }

    /**
     * Predict if text is spam
     * @param {string} text 
     * @returns {Object} Prediction details
     */
    predict(text) {
        const words = this.tokenize(text);
        if (words.length === 0) return { isSpam: false, probability: 0, wordScores: {} };

        // Prior probabilities (Log to prevent math underflow on tiny numbers)
        const totalDocs = this.docCount.spam + this.docCount.ham;
        
        // If no training data, default safely
        if (totalDocs === 0) return { isSpam: false, probability: 0, wordScores: {} };

        // Use Laplace smoothing (add 1) for priors if a class is empty
        const pSpamPrior = Math.log((this.docCount.spam + 1) / (totalDocs + 2));
        const pHamPrior = Math.log((this.docCount.ham + 1) / (totalDocs + 2));

        let logSpam = pSpamPrior;
        let logHam = pHamPrior;

        const vocabSize = this.vocabulary.size;
        const wordScores = {};

        // Calculate conditional probabilities
        words.forEach(word => {
            // Laplace smoothing (alpha = 1)
            const countSpam = this.wordCount.spam[word] || 0;
            const countHam = this.wordCount.ham[word] || 0;

            const pWordSpam = Math.log((countSpam + 1) / (this.totalWords.spam + vocabSize));
            const pWordHam = Math.log((countHam + 1) / (this.totalWords.ham + vocabSize));

            logSpam += pWordSpam;
            logHam += pWordHam;

            // Calculate "spamminess" of this individual word for UI feedback
            // Simplistic relative risk score
            if (this.vocabulary.has(word)) {
                // Not smoothing relative risk as heavily so UI reflects raw training biases better
                const riskSpam = (countSpam + 0.1) / (this.totalWords.spam + 1);
                const riskHam = (countHam + 0.1) / (this.totalWords.ham + 1);
                const ratio = riskSpam / riskHam;
                wordScores[word] = ratio; 
            }
        });

        // Convert log probabilities back to standard percentage probability
        // Since logs are negative, we calculate e^(logSpam - maxLog) to prevent standard underflow
        const maxLog = Math.max(logSpam, logHam);
        const expSpam = Math.exp(logSpam - maxLog);
        const expHam = Math.exp(logHam - maxLog);
        
        const probSpam = expSpam / (expSpam + expHam);

        return {
            isSpam: probSpam > 0.5,
            probability: probSpam,
            wordScores: wordScores,
            tokens: words
        };
    }

    /**
     * Serialize to JSON for persistence
     */
    toJSON() {
        return {
            vocabulary: Array.from(this.vocabulary),
            docCount: this.docCount,
            wordCount: this.wordCount,
            totalWords: this.totalWords
        };
    }

    /**
     * Load from JSON for persistence
     */
    fromJSON(data) {
        if (!data) return;
        this.vocabulary = new Set(data.vocabulary || []);
        this.docCount = data.docCount || { spam: 0, ham: 0 };
        this.wordCount = data.wordCount || { spam: {}, ham: {} };
        this.totalWords = data.totalWords || { spam: 0, ham: 0 };
    }
}
