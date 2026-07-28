import Groq from "groq-sdk";
import dotenv from "dotenv";

dotenv.config();

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

async function main() {
    const response = await groq.chat.completions.create({
        messages: [{role: 'user', content: 'Say hello in one sentence'}],
        model: 'llama-3.3-70b-versatile'
    });

    console.log('Groq message:', response.choices[0].message?.content)
}

main().catch(console.error);