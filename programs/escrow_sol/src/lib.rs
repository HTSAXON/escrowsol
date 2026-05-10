use anchor_lang::prelude::*;
use anchor_lang::system_program;

// This is your program's public key and it will update
// automatically when you build the project.
declare_id!("DWvM9LCk1LZkSc1Ep97iU9woKTVkbXjeUhapi1rXjHvA");

#[program]
mod escrow_sol {
    use super::*;

    pub fn initialize_escrow(
        ctx: Context<InitializeEscrow>,
        amount: u64,
        client: Pubkey,
        freelancer: Pubkey,
    ) -> Result<()> {
        let escrow_account = &mut ctx.accounts.escrow_account;
        escrow_account.client = client;
        escrow_account.freelancer = freelancer;
        escrow_account.amount = amount;
        escrow_account.is_funded = false;
        escrow_account.is_completed = false;
        escrow_account.bump = ctx.bumps.escrow_account;
        Ok(())
    }

    pub fn fund_escrow(ctx: Context<FundEscrow>) -> Result<()> {
        let escrow_account = &mut ctx.accounts.escrow_account;
        require!(!escrow_account.is_funded, ErrorCode::AlreadyFunded);

        let amount = escrow_account.amount;

        // Transfer SOL from client to escrow account
        let cpi_context = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.client.to_account_info(),
                to: escrow_account.to_account_info(),
            },
        );
        system_program::transfer(cpi_context, amount)?;

        escrow_account.is_funded = true;
        Ok(())
    }

    pub fn release_funds(ctx: Context<ReleaseFunds>) -> Result<()> {
        let escrow_account = &mut ctx.accounts.escrow_account;
        require!(escrow_account.is_funded, ErrorCode::NotFunded);
        require!(!escrow_account.is_completed, ErrorCode::AlreadyCompleted);
        require!(ctx.accounts.client.key() == escrow_account.client, ErrorCode::Unauthorized);

        let total_amount = escrow_account.amount;
        // 3% fee
        let fee = (total_amount as f64 * 0.03) as u64;
        let freelancer_amount = total_amount - fee;

        // Decrease escrow lamports
        **escrow_account.to_account_info().try_borrow_mut_lamports()? -= total_amount;
        
        // Increase freelancer lamports
        **ctx.accounts.freelancer.try_borrow_mut_lamports()? += freelancer_amount;
        
        // Increase platform fee lamports
        **ctx.accounts.platform.try_borrow_mut_lamports()? += fee;

        escrow_account.is_completed = true;
        Ok(())
    }

    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        let escrow_account = &mut ctx.accounts.escrow_account;
        require!(escrow_account.is_funded, ErrorCode::NotFunded);
        require!(!escrow_account.is_completed, ErrorCode::AlreadyCompleted);
        require!(ctx.accounts.client.key() == escrow_account.client, ErrorCode::Unauthorized);

        let amount = escrow_account.amount;

        // Decrease escrow lamports
        **escrow_account.to_account_info().try_borrow_mut_lamports()? -= amount;
        
        // Increase client lamports
        **ctx.accounts.client.try_borrow_mut_lamports()? += amount;

        escrow_account.is_funded = false;
        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitializeEscrow<'info> {
    #[account(
        init,
        payer = payer,
        space = 8 + 32 + 32 + 8 + 1 + 1 + 1,
        seeds = [b"escrow", client.key().as_ref(), freelancer.key().as_ref()],
        bump
    )]
    pub escrow_account: Account<'info, EscrowAccount>,
    
    #[account(mut)]
    pub payer: Signer<'info>, // could be client or platform

    /// CHECK: Safe
    pub client: AccountInfo<'info>,
    
    /// CHECK: Safe
    pub freelancer: AccountInfo<'info>,
    
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct FundEscrow<'info> {
    #[account(mut, has_one = client)]
    pub escrow_account: Account<'info, EscrowAccount>,
    
    #[account(mut)]
    pub client: Signer<'info>,
    
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ReleaseFunds<'info> {
    #[account(mut, has_one = client, has_one = freelancer)]
    pub escrow_account: Account<'info, EscrowAccount>,
    
    pub client: Signer<'info>,
    
    /// CHECK: Safe
    #[account(mut)]
    pub freelancer: AccountInfo<'info>,
    
    /// CHECK: Platform fee wallet
    #[account(mut)]
    pub platform: AccountInfo<'info>,
}

#[derive(Accounts)]
pub struct Refund<'info> {
    #[account(mut, has_one = client)]
    pub escrow_account: Account<'info, EscrowAccount>,
    
    #[account(mut)]
    pub client: Signer<'info>,
}

#[account]
pub struct EscrowAccount {
    pub client: Pubkey,
    pub freelancer: Pubkey,
    pub amount: u64,
    pub is_funded: bool,
    pub is_completed: bool,
    pub bump: u8,
}

#[error_code]
pub enum ErrorCode {
    #[msg("Escrow is already funded.")]
    AlreadyFunded,
    #[msg("Escrow is not funded yet.")]
    NotFunded,
    #[msg("Escrow is already completed.")]
    AlreadyCompleted,
    #[msg("Unauthorized access.")]
    Unauthorized,
}
