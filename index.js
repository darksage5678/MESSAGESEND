require('dotenv').config();
const { Client, GatewayIntentBits } = require('discord.js');

const tokens = [process.env.TOKEN1, process.env.TOKEN2, process.env.TOKEN3, process.env.TOKEN4, process.env.TOKEN5];

tokens.forEach((token, index) => {
    if (!token) return;

    const botIndex = index + 1;

    const client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent,
            GatewayIntentBits.GuildMembers, // 서버 멤버 목록을 불러오기 위해 필수
        ],
    });

    client.once('clientReady', () => {
        console.log(`[봇 ${botIndex}] 로그인 완료: ${client.user.tag}`);
    });

    client.on('messageCreate', async (message) => {
        if (message.author.bot || !message.guild) return;

        const prefix = '!';
        if (!message.content.startsWith(prefix)) return;

        const args = message.content.slice(prefix.length).trim().split(/ +/);
        const command = args.shift().toLowerCase();

        if (command === '전송') {
            const textToSend = args.join(' ');
            if (!textToSend) {
                return message.reply('전송할 내용을 입력해주세요! (예: `!전송 공지 내용`)');
            }

            const statusMessage = await message.reply('🚀 초고속 공지 전송을 시작합니다...');

            try {
                // 서버의 모든 멤버 정보를 캐시에 불러옵니다.
                await message.guild.members.fetch();

                // ⭐ 봇과 명령어 작성자(본인)를 제외하고 나머지 멤버만 필터링
                const members = message.guild.members.cache.filter(
                    member => !member.user.bot && member.id !== message.author.id
                );
                const memberArray = Array.from(members.values());

                let successCount = 0;
                let failCount = 0;
                const serverName = message.guild.name;
                const noticeMessage = `📢 **[${serverName} 공지]**\n\n${textToSend}`;

                // ⭐ 명령어를 보낸 본인에게는 여기서 딱 1번만 발송
                try {
                    await message.author.send(noticeMessage);
                } catch (e) {
                    console.log('명령어 전송자에게 DM 발송 실패 (DM 차단 등)');
                }

                // 초고속 병렬 처리 (본인을 제외한 나머지 멤버 대상)
                const promises = memberArray.map(async (member) => {
                    try {
                        await member.send(noticeMessage);
                        return 'success';
                    } catch (err) {
                        return 'fail';
                    }
                });

                const results = await Promise.all(promises);

                results.forEach((res) => {
                    if (res === 'success') successCount++;
                    else failCount++;
                });

                await statusMessage.edit(
                    `✅ **전송이 완료되었습니다! ([봇 ${botIndex}])**\n` +
                    `• **성공:** ${successCount}명\n` +
                    `• **실패:** ${failCount}명 (DM 닫힘/차단 등)`
                );

            } catch (error) {
                console.error(`[봇 ${botIndex}] 전송 중 오류 발생:`, error);
                await statusMessage.edit('❌ 공지 전송 중 오류가 발생했습니다. (봇의 권한을 확인해주세요)');
            }
        }
    });

    client.login(token).catch(err => {
        console.error(`[봇 ${botIndex}] 로그인 실패 (토큰을 확인해주세요):`, err.message);
    });
});